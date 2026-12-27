/**
 * RPC plumbing: build a call, simulate it, decode what comes back.
 *
 * Every read in this layer is a simulated invocation. Soroban has no "view"
 * call, so asking a contract what it holds means building a transaction,
 * handing it to the RPC, and reading the return value out of the simulation.
 * Nothing here signs anything or touches the ledger.
 */

import {
  Account,
  Address,
  Contract,
  Networks,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import type { Delegation, Rules } from "../types";
import { ChainError, describe, messageOf } from "./errors";

export interface Net {
  server: rpc.Server;
  networkPassphrase: string;
  /**
   * Source account for read-only simulation. It needs no funds and never
   * signs: the RPC only wants a well-formed envelope. Verified against
   * soroban-testnet with an account that has never existed.
   */
  simSource: string;
  /** Fee on the unprepared envelope. Simulation replaces it; this is a ceiling. */
  baseFee: string;
}

export function makeNet(opts: {
  rpcUrl?: string;
  networkPassphrase?: string;
  simSource?: string;
  baseFee?: string;
}): Net {
  return {
    server: new rpc.Server(opts.rpcUrl ?? "https://soroban-testnet.stellar.org"),
    networkPassphrase: opts.networkPassphrase ?? Networks.TESTNET,
    simSource: opts.simSource ?? DEFAULT_SIM_SOURCE,
    baseFee: opts.baseFee ?? "1000000",
  };
}

/**
 * A fixed, unfunded account used only as an envelope's source for read-only
 * simulation. Deliberately not random: a constant makes a failing read
 * reproducible, and no key for it exists anywhere.
 */
const DEFAULT_SIM_SOURCE = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

// ------------------------------------------------------------------ encoding

export function addr(a: string): xdr.ScVal {
  return new Address(a).toScVal();
}

export function i128(n: bigint): xdr.ScVal {
  return nativeToScVal(n, { type: "i128" });
}

export function u64(n: number | bigint): xdr.ScVal {
  return nativeToScVal(BigInt(n), { type: "u64" });
}

export function u32(n: number): xdr.ScVal {
  return xdr.ScVal.scvU32(n);
}

/**
 * The `Rules` struct, hand-built rather than handed to `nativeToScVal`.
 *
 * A Soroban struct is a map whose keys must be in sorted order; getting the
 * order or a field's integer width wrong produces a struct the contract
 * decodes into different numbers, which it would then silently enforce.
 * Verified byte-for-byte against the XDR the deployed vault returns from
 * `rules()`.
 */
export function rulesToScVal(r: Rules): xdr.ScVal {
  const entry = (key: string, val: xdr.ScVal) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });
  return xdr.ScVal.scvMap([
    entry("max_util_bps", u32(r.maxUtilBps)),
    entry("max_venue_bps", u32(r.maxVenueBps)),
    entry("min_gain_bps", u32(r.minGainBps)),
    entry("min_interval", u64(r.minInterval)),
    entry("venues", xdr.ScVal.scvVec(r.venues.map(addr))),
  ]);
}

// ------------------------------------------------------------------ decoding

interface NativeRules {
  venues: string[];
  max_venue_bps: number;
  min_gain_bps: number;
  max_util_bps: number;
  min_interval: bigint;
}

export function rulesFromNative(v: unknown): Rules {
  const r = v as NativeRules;
  return {
    venues: [...r.venues],
    maxVenueBps: Number(r.max_venue_bps),
    minGainBps: Number(r.min_gain_bps),
    maxUtilBps: Number(r.max_util_bps),
    minInterval: Number(r.min_interval),
  };
}

export function delegationFromNative(v: unknown): Delegation | null {
  if (v === null || v === undefined) return null;
  const d = v as { router: string; expires_at: bigint };
  return { router: d.router, expiresAt: Number(d.expires_at) };
}

// ----------------------------------------------------------------- simulating

export function buildCall(
  net: Net,
  source: Account,
  contractId: string,
  fn: string,
  args: xdr.ScVal[],
): Transaction {
  return new TransactionBuilder(source, {
    fee: net.baseFee,
    networkPassphrase: net.networkPassphrase,
  })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(180)
    .build();
}

export type Simulated =
  | { ok: true; tx: Transaction; sim: rpc.Api.SimulateTransactionSuccessResponse }
  | { ok: false; failure: ReturnType<typeof describe> };

/**
 * Simulate one contract call. Never throws for a chain-side problem: a refusal,
 * a dead contract and an unreachable RPC all come back as `ok: false` with the
 * best message we can produce. It throws only for a malformed address, which is
 * a programming error in the caller.
 */
export async function simulateCall(
  net: Net,
  source: Account,
  contractId: string,
  fn: string,
  args: xdr.ScVal[],
): Promise<Simulated> {
  let tx: Transaction;
  try {
    tx = buildCall(net, source, contractId, fn, args);
  } catch {
    // `new Contract` rejects anything that is not a C-strkey, which is the one
    // failure here that is a caller's mistake rather than the chain's answer.
    return {
      ok: false,
      failure: {
        ok: false,
        message: `${contractId} is not a Stellar contract address.`,
      },
    };
  }

  let sim: rpc.Api.SimulateTransactionResponse;
  try {
    sim = await net.server.simulateTransaction(tx);
  } catch (e) {
    return {
      ok: false,
      failure: { ok: false, message: `Could not reach the network: ${messageOf(e)}` },
    };
  }

  if (rpc.Api.isSimulationError(sim)) {
    return { ok: false, failure: describe(sim.error, sim.events) };
  }
  if (rpc.Api.isSimulationRestore(sim)) {
    return {
      ok: false,
      failure: {
        ok: false,
        message:
          "This vault's state has expired from the ledger and must be restored before it can be used.",
      },
    };
  }
  return { ok: true, tx, sim };
}

/** A read that must succeed. Throws `ChainError`, carrying the code if typed. */
export async function readCall<T>(
  net: Net,
  contractId: string,
  fn: string,
  args: xdr.ScVal[] = [],
): Promise<T> {
  const source = new Account(net.simSource, "0");
  const out = await simulateCall(net, source, contractId, fn, args);
  if (!out.ok) {
    const { errorCode, errorName, message } = out.failure;
    throw new ChainError(
      `Could not read ${fn}() from ${contractId}. ${message ?? ""}`.trim(),
      errorCode,
      errorName,
    );
  }
  const retval = out.sim.result?.retval;
  if (!retval) throw new ChainError(`${contractId}.${fn}() returned nothing.`);
  return scValToNative(retval) as T;
}
