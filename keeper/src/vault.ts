/**
 * Reading and driving a Covenant vault from the keeper's side.
 *
 * The keeper holds its own key and nothing else. That key can propose moves
 * and can do nothing else with the vault's money: the contract sees to that,
 * not this file.
 */

import {
  Address,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { padResources } from "./pad.js";
import type { Move } from "./policy.js";

export const CONTRACT_ERRORS: Record<number, string> = {
  1: "NotOwner",
  2: "NotRouter",
  3: "NoDelegation",
  4: "DelegationExpired",
  5: "VenueNotAllowed",
  6: "ConcentrationExceeded",
  7: "GainTooSmall",
  8: "VenueTooUtilised",
  9: "CooldownActive",
  10: "AmountNotPositive",
  11: "InsufficientIdle",
  12: "InsufficientPosition",
  13: "SameVenue",
  14: "BadRules",
  15: "VenueHasFunds",
};

export interface OnChainRules {
  venues: string[];
  maxVenueBps: number;
  minGainBps: number;
  maxUtilBps: number;
  minInterval: number;
}

export interface Outcome {
  ok: boolean;
  hash?: string;
  errorCode?: number;
  errorName?: string;
  message?: string;
}

/** Pulls `Error(Contract, #N)` out of whatever the RPC gave back. */
export function contractError(blob: unknown): number | undefined {
  const m = /Error\(Contract,\s*#(\d+)\)/.exec(
    typeof blob === "string" ? blob : JSON.stringify(blob ?? ""),
  );
  return m?.[1] ? Number(m[1]) : undefined;
}

export class VaultClient {
  private readonly server: rpc.Server;

  constructor(
    private readonly vault: string,
    private readonly keypair: Keypair,
    private readonly rpcUrl = "https://soroban-testnet.stellar.org",
    private readonly passphrase = Networks.TESTNET,
  ) {
    this.server = new rpc.Server(rpcUrl);
  }

  get address() {
    return this.keypair.publicKey();
  }

  private async build(fn: string, args: xdr.ScVal[]) {
    const account = await this.server.getAccount(this.keypair.publicKey());
    return new TransactionBuilder(account, {
      fee: "2000000",
      networkPassphrase: this.passphrase,
    })
      .addOperation(new Contract(this.vault).call(fn, ...args))
      .setTimeout(120)
      .build();
  }

  /** Asks the network what would happen. Signs nothing, sends nothing. */
  async simulate(fn: string, args: xdr.ScVal[]): Promise<Outcome> {
    const sim = await this.server.simulateTransaction(await this.build(fn, args));
    if (rpc.Api.isSimulationError(sim)) {
      const code = contractError(sim.error);
      return {
        ok: false,
        errorCode: code,
        errorName: code ? CONTRACT_ERRORS[code] : undefined,
        message: sim.error,
      };
    }
    return { ok: true };
  }

  async read<T>(fn: string, args: xdr.ScVal[] = []): Promise<T> {
    const sim = await this.server.simulateTransaction(await this.build(fn, args));
    if (rpc.Api.isSimulationError(sim)) throw new Error(`${fn}: ${sim.error}`);
    return scValToNative(sim.result!.retval) as T;
  }

  /** Simulate, widen the measured budget (see pad.ts), and assemble. */
  async prepare(fn: string, args: xdr.ScVal[]) {
    const tx = await this.build(fn, args);
    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
    padResources(sim);
    return rpc.assembleTransaction(tx, sim).build();
  }

  /** Simulate, sign, submit, and wait for the ledger to settle it. */
  async send(fn: string, args: xdr.ScVal[]): Promise<Outcome> {
    let prepared;
    try {
      prepared = await this.prepare(fn, args);
    } catch (e) {
      const code = contractError(e instanceof Error ? e.message : e);
      return {
        ok: false,
        errorCode: code,
        errorName: code ? CONTRACT_ERRORS[code] : undefined,
        message: e instanceof Error ? e.message : String(e),
      };
    }
    prepared.sign(this.keypair);

    const sent = await this.server.sendTransaction(prepared);
    if (sent.status === "ERROR") {
      return { ok: false, message: JSON.stringify(sent.errorResult) };
    }
    // The network did not take it; there is nothing on the ledger to wait for.
    if (sent.status === "TRY_AGAIN_LATER") {
      return { ok: false, hash: sent.hash, message: "the network is busy; nothing was sent, try again" };
    }
    for (let i = 0; i < 40; i++) {
      const got = await this.server.getTransaction(sent.hash);
      if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        return { ok: true, hash: sent.hash };
      }
      if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
        const code = contractError(got.resultXdr?.toXDR("base64"));
        return {
          ok: false,
          hash: sent.hash,
          errorCode: code,
          errorName: code ? CONTRACT_ERRORS[code] : undefined,
        };
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    return { ok: false, hash: sent.hash, message: "the ledger did not settle it in time" };
  }

  async rules(): Promise<OnChainRules> {
    const r = await this.read<Record<string, unknown>>("rules");
    return {
      venues: (r.venues as string[]) ?? [],
      maxVenueBps: Number(r.max_venue_bps),
      minGainBps: Number(r.min_gain_bps),
      maxUtilBps: Number(r.max_util_bps),
      minInterval: Number(r.min_interval),
    };
  }

  total() { return this.read<bigint>("total"); }
  owner() { return this.read<string>("owner"); }

  /** The router's permission, or null when the owner revoked it. */
  async delegation(): Promise<{ router: string; expiresAt: number } | null> {
    const d = await this.read<{ router: string; expires_at: bigint } | null | undefined>("delegation");
    return d ? { router: d.router, expiresAt: Number(d.expires_at) } : null;
  }
  lastMove() { return this.read<bigint>("last_move"); }

  position(venue: string) {
    return this.read<bigint>("position", [new Address(venue).toScVal()]);
  }

  async ledger() {
    return (await this.server.getLatestLedger()).sequence;
  }

  /** Carries out a move the policy chose. The contract still decides. */
  execute(move: Move): Promise<Outcome> {
    const amount = nativeToScVal(move.amount, { type: "i128" });
    if (move.kind === "invest") {
      return this.send("invest", [new Address(move.to).toScVal(), amount]);
    }
    return this.send("rebalance", [
      new Address(move.from).toScVal(),
      new Address(move.to).toScVal(),
      amount,
    ]);
  }
}
