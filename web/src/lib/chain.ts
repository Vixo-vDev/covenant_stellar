/**
 * Covenant's chain layer: the `Chain` interface, implemented against the
 * contracts deployed on Stellar testnet.
 *
 * Two shapes of call live here and they behave differently on purpose.
 *
 * **Reads and simulations** go out over RPC as simulated invocations from an
 * unfunded account that holds no key. They need no wallet, cost nothing and
 * change nothing. `simulateInvest` and `simulateRebalance` exist so the
 * interface can show a depositor *which rule* would stop a move before anyone
 * is asked to sign — see `chain/errors.ts` for how the rule is recovered.
 *
 * **Writes** simulate first, and a refusal returned by that simulation is
 * returned to the caller, typed, without the wallet ever being opened. Soroban
 * works this way for everyone: a call the contract rejects never reaches the
 * ledger, so a refused move has no transaction hash to show.
 */

import {
  Account,
  Address,
  Networks,
  Transaction,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import type {
  Address as Addr,
  Chain,
  TxResult,
  VaultState,
  Venue,
} from "./types";
import { errorFromEvents, messageOf, refusalResult } from "./chain/errors";
import {
  addr,
  delegationFromNative,
  i128,
  makeNet,
  readCall,
  rulesFromNative,
  rulesToScVal,
  simulateCall,
  u64,
} from "./chain/net";
import { venueIdentity } from "./chain/venues";
import { padResources } from "./chain/pad";
import { WalletLink, WalletUnavailable, remembered , type WalletLike } from "./chain/wallet";

export { VENUE_DIRECTORY, venueIdentity } from "./chain/venues";
export type { VenueIdentity } from "./chain/venues";
export { ChainError } from "./chain/errors";
export { WalletUnavailable } from "./chain/wallet";
export type { Net } from "./chain/net";

export interface ChainOptions {
  /** Defaults to testnet, which is where Covenant is deployed. */
  network?: "testnet" | "mainnet";
  /** Required for mainnet; defaults to the public testnet RPC otherwise. */
  rpcUrl?: string;
  networkPassphrase?: string;
  /** Override the unfunded account used as a simulation envelope's source. */
  simSource?: string;
  /** How long to wait for a submitted transaction to close, in seconds. */
  confirmTimeout?: number;
  /** Sign with something other than the wallet kit: the test wallet. */
  wallet?: WalletLike;
}

export function createChain(opts: ChainOptions = {}): Chain {
  const network = opts.network ?? "testnet";
  const net = makeNet({
    rpcUrl: opts.rpcUrl,
    networkPassphrase:
      opts.networkPassphrase ?? (network === "mainnet" ? Networks.PUBLIC : Networks.TESTNET),
    simSource: opts.simSource,
  });
  const wallet: WalletLike = opts.wallet ?? new WalletLink(net.networkPassphrase);
  const confirmTimeout = opts.confirmTimeout ?? 45;

  // Survives a page reload; the wallet is re-opened lazily on the next signature.
  let address: Addr | null = remembered().address;

  // ------------------------------------------------------------------ reads

  async function readLedger(): Promise<number> {
    const latest = await net.server.getLatestLedger();
    return latest.sequence;
  }

  async function readVenue(vault: Addr, venue: Addr): Promise<Venue> {
    const [apyBps, utilBps, balance] = await Promise.all([
      readCall<number>(net, venue, "apy_bps"),
      readCall<number>(net, venue, "util_bps"),
      readCall<bigint>(net, venue, "balance", [addr(vault)]),
    ]);
    const { label, real } = venueIdentity(venue);
    return {
      address: venue,
      label,
      real,
      apyBps: Number(apyBps),
      utilBps: Number(utilBps),
      balance: BigInt(balance),
    };
  }

  async function readVault(vault: Addr): Promise<VaultState> {
    // `rules` first: the allowlist decides which venues there are to read, and
    // a failure here is the one worth reporting plainly (wrong address, or
    // testnet reset out from under us).
    const rules = rulesFromNative(await readCall<unknown>(net, vault, "rules"));

    const [owner, token, delegationRaw, lastMoveRaw, ledger] = await Promise.all([
      readCall<string>(net, vault, "owner"),
      readCall<string>(net, vault, "token"),
      readCall<unknown>(net, vault, "delegation"),
      readCall<bigint>(net, vault, "last_move"),
      readLedger(),
    ]);

    const [idle, venues] = await Promise.all([
      readCall<bigint>(net, token, "balance", [addr(vault)]),
      Promise.all(rules.venues.map((v) => readVenue(vault, v))),
    ]);

    return {
      vault,
      owner,
      token,
      rules,
      delegation: delegationFromNative(delegationRaw),
      idle: BigInt(idle),
      venues,
      lastMove: Number(lastMoveRaw),
      ledger,
    };
  }

  // ------------------------------------------------------------ simulations

  /**
   * Both of these run from the unfunded source account. Soroban records
   * `require_auth` during simulation instead of checking a signature, so these
   * answer "what do the rules say about this move", not "may *you* make it".
   * Whether the connected wallet is the delegated router is a question the UI
   * answers from `VaultState.delegation`.
   */
  async function simulateMove(
    vault: Addr,
    fn: "invest" | "rebalance",
    args: xdr.ScVal[],
  ): Promise<TxResult> {
    const source = new Account(net.simSource, "0");
    const out = await simulateCall(net, source, vault, fn, args);
    if (!out.ok) return out.failure;
    return { ok: true, message: "The covenant permits this move." };
  }

  // ----------------------------------------------------------------- writes

  async function send(
    vault: Addr,
    fn: string,
    args: xdr.ScVal[],
  ): Promise<TxResult> {
    if (!address) {
      return { ok: false, message: "Connect a wallet before signing anything." };
    }

    let source: Account;
    try {
      source = await net.server.getAccount(address);
    } catch (e) {
      return {
        ok: false,
        message: `Could not load ${short(address)} from the network. It may be unfunded. (${messageOf(e)})`,
      };
    }

    const out = await simulateCall(net, source, vault, fn, args);
    if (!out.ok) return out.failure; // a refusal: the wallet is never opened

    const wrongSigner = authorizerOtherThan(out.sim.result?.auth, address);
    if (wrongSigner) {
      return {
        ok: false,
        message: `This call must be authorised by ${short(wrongSigner)}, and the connected wallet is ${short(address)}.`,
      };
    }

    let prepared: Transaction;
    try {
      padResources(out.sim);
      prepared = rpc.assembleTransaction(out.tx, out.sim).build();
    } catch (e) {
      return { ok: false, message: `Could not prepare the transaction: ${messageOf(e)}` };
    }

    let signedXdr: string;
    try {
      signedXdr = await wallet.sign(prepared.toXDR(), address);
    } catch (e) {
      if (e instanceof WalletUnavailable) return { ok: false, message: e.message };
      return { ok: false, message: `The wallet did not sign: ${messageOf(e)}` };
    }

    return submit(signedXdr);
  }

  async function submit(signedXdr: string): Promise<TxResult> {
    let signed: Transaction;
    try {
      signed = TransactionBuilder.fromXDR(signedXdr, net.networkPassphrase) as Transaction;
    } catch (e) {
      return { ok: false, message: `The wallet returned an envelope we cannot read: ${messageOf(e)}` };
    }

    let sent: rpc.Api.SendTransactionResponse;
    try {
      sent = await net.server.sendTransaction(signed);
    } catch (e) {
      return { ok: false, message: `Could not submit: ${messageOf(e)}` };
    }

    if (sent.status === "ERROR") {
      return rejected(
        sent.hash,
        sent.errorResult?.result().switch().name,
        sent.diagnosticEvents,
        "The network would not accept the transaction",
      );
    }
    if (sent.status === "DUPLICATE") {
      return { ok: false, hash: sent.hash, message: "This transaction was already submitted." };
    }

    let settled: rpc.Api.GetTransactionResponse;
    try {
      settled = await net.server.pollTransaction(sent.hash, {
        attempts: Math.max(1, Math.ceil(confirmTimeout / 2)),
        sleepStrategy: () => 2000,
      });
    } catch (e) {
      return {
        ok: false,
        hash: sent.hash,
        message: `Submitted, but we lost track of it: ${messageOf(e)}`,
      };
    }

    if (settled.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return { ok: true, hash: sent.hash };
    }
    if (settled.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
      return {
        ok: false,
        hash: sent.hash,
        message: `Submitted but not yet in a ledger after ${confirmTimeout}s. It may still land.`,
      };
    }
    // FAILED on-ledger. Simulation passed, so this is a fee, sequence or auth
    // problem, or state that moved between simulating and closing.
    return rejected(
      sent.hash,
      settled.resultXdr.result().switch().name,
      settled.diagnosticEventsXdr,
      "The transaction reached a ledger and failed",
    );
  }

  // ------------------------------------------------------------------ shape

  return {
    network,

    async connect(): Promise<Addr> {
      const picked = await wallet.connect();
      address = picked;
      return picked;
    },

    async disconnect(): Promise<void> {
      address = null;
      await wallet.disconnect();
    },

    connected(): Addr | null {
      return address;
    },

    readVault,
    readLedger,

    deposit: (vault, amount) => send(vault, "deposit", [i128(amount)]),
    withdraw: (vault, amount) => send(vault, "withdraw", [i128(amount)]),
    setRules: (vault, rules) => send(vault, "set_rules", [rulesToScVal(rules)]),
    delegate: (vault, router, expiresAt) =>
      send(vault, "delegate", [addr(router), u64(expiresAt)]),
    revoke: (vault) => send(vault, "revoke", []),

    simulateInvest: (vault, venue, amount) =>
      simulateMove(vault, "invest", [addr(venue), i128(amount)]),
    simulateRebalance: (vault, from, to, amount) =>
      simulateMove(vault, "rebalance", [addr(from), addr(to), i128(amount)]),

    explorerTx: (hash) => `${explorerRoot(network)}/tx/${hash}`,
    // Accounts (G…) and contracts (C…) live under different paths.
    explorerContract: (address) => `${explorerRoot(network)}/${address.startsWith("G") ? "account" : "contract"}/${address}`,
  };
}

// ----------------------------------------------------------------- helpers

function explorerRoot(network: "testnet" | "mainnet"): string {
  return `https://stellar.expert/explorer/${network === "mainnet" ? "public" : "testnet"}`;
}

function short(a: string): string {
  return `${a.slice(0, 4)}…${a.slice(-4)}`;
}

/**
 * A transaction the network or the ledger rejected. A contract refusal should
 * never arrive here — simulation catches those first — but if one does, the
 * diagnostic events still carry the code, so it is still reported as a refusal
 * rather than as a transaction result code nobody can read.
 */
function rejected(
  hash: string,
  resultCode: string | undefined,
  events: xdr.DiagnosticEvent[] | undefined,
  preamble: string,
): TxResult {
  const refusal = errorFromEvents(events);
  if (refusal) return { ...refusalResult(refusal), hash };
  return {
    ok: false,
    hash,
    message: resultCode ? `${preamble}: ${resultCode}.` : `${preamble}.`,
  };
}

/**
 * Soroban hands back `sourceAccount` credentials when the required authoriser
 * is the transaction's own source, and `address` credentials when it is anyone
 * else. The second case means the connected wallet cannot authorise this call
 * on its own, which is worth saying before asking it to sign a doomed envelope.
 */
function authorizerOtherThan(
  auth: readonly xdr.SorobanAuthorizationEntry[] | undefined,
  source: string,
): string | null {
  for (const entry of auth ?? []) {
    const creds = entry.credentials();
    if (creds.switch().name !== "sorobanCredentialsAddress") continue;
    let who: string;
    try {
      who = Address.fromScAddress(creds.address().address()).toString();
    } catch {
      continue;
    }
    if (who !== source) return who;
  }
  return null;
}

/** The deployed testnet addresses this layer was written and verified against. */
export const TESTNET = {
  /** Six venues, four of them live Blend reserves. What the interface opens on. */
  vault: "CCELBRGDOFWULXSGGURG6VIUVE3OTVHUJYUVMPVWOCFNUAFBUMFF4ZJE",
  vaultMock: "CAKET6D4PQWXUMTIIBDI67VI4PFJAUM55OCQBBGO4TPLEX4RNM6BMOHG",
  vaultBlend: "CAXQGTRHO3MF6ZKZAQFKNRANNY3ZDIE6A3GSNWCBVSXEB6CXY3EL5WYN",
  blendAdapter: "CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6",
  xlm: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  owner: "GAYQ23O5EZOJZONPTIHKOZLR7HXMQ2FT3SRK3VUKKWETELDJNLKOJD57",
  rpcUrl: "https://soroban-testnet.stellar.org",
} as const;
