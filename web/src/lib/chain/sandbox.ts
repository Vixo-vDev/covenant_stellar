/**
 * "Try it without a wallet": a throwaway testnet key and a vault of its own,
 * made in the visitor's browser, so anyone can sign real transactions on the
 * page without installing anything.
 *
 * The key is minted here, funded by Friendbot with test XLM, and lives in this
 * tab's sessionStorage only: close the tab and it is gone. It never leaves the
 * browser. The vault is deployed from the same code, with the same rules, as
 * the example vault the page normally opens on, so it behaves the same.
 *
 * If Friendbot or the network refuses, the page can fall back to the simulated
 * vault (lib/mock) instead, and says so.
 */

import { Address, Contract, Keypair, Networks, Operation, TransactionBuilder, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Address as Addr } from "../types";
import { WalletUnavailable, type WalletLike } from "./wallet";

export interface Sandbox {
  secret: string;
  owner: Addr;
  vault: Addr;
}

export type Mode = "sandbox" | "sim";
export type Step = "key" | "fund" | "vault";

export class SandboxError extends Error {
  constructor(
    readonly step: Step,
    message: string,
  ) {
    super(message);
    this.name = "SandboxError";
  }
}

const KEY = "covenant.sandbox";
const MODE = "covenant.mode";
const REMEMBERED_ADDRESS = "covenant.wallet.address";
const REMEMBERED_WALLET = "covenant.wallet.id";

function session(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Which way this tab is running: its own test vault, the simulation, or neither. */
export function currentMode(): Mode | null {
  const m = session()?.getItem(MODE);
  if (m === "sim") return "sim";
  if (m === "sandbox" && loadSandbox()) return "sandbox";
  return null;
}

export function loadSandbox(): Sandbox | null {
  try {
    const raw = session()?.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Sandbox) : null;
    return s && typeof s.secret === "string" && typeof s.vault === "string" ? s : null;
  } catch {
    return null;
  }
}

function remember(address: Addr) {
  try {
    localStorage.setItem(REMEMBERED_ADDRESS, address);
    localStorage.setItem(REMEMBERED_WALLET, "sandbox");
  } catch {
    // storage off: the visitor connects with one click instead
  }
}

export function enterSandbox(s: Sandbox) {
  session()?.setItem(KEY, JSON.stringify(s));
  session()?.setItem(MODE, "sandbox");
  remember(s.owner);
}

export function enterSimulation() {
  session()?.setItem(MODE, "sim");
}

/** Back to the example vault and a real wallet. */
export function leave() {
  session()?.removeItem(KEY);
  session()?.removeItem(MODE);
  try {
    if (localStorage.getItem(REMEMBERED_WALLET) === "sandbox") {
      localStorage.removeItem(REMEMBERED_ADDRESS);
      localStorage.removeItem(REMEMBERED_WALLET);
    }
  } catch {
    // nothing remembered, nothing to forget
  }
}

/** Signs with the tab's test key. Only ever built when a sandbox exists. */
export class SandboxWallet implements WalletLike {
  constructor(private readonly sandbox: Sandbox) {}

  async connect(): Promise<Addr> {
    remember(this.sandbox.owner);
    return this.sandbox.owner;
  }

  async sign(xdrEnvelope: string, address: Addr): Promise<string> {
    if (address !== this.sandbox.owner) {
      throw new WalletUnavailable(`The test wallet is ${this.sandbox.owner}, not ${address}.`);
    }
    const tx = TransactionBuilder.fromXDR(xdrEnvelope, Networks.TESTNET);
    tx.sign(Keypair.fromSecret(this.sandbox.secret));
    return tx.toXDR();
  }

  async disconnect(): Promise<void> {}
}

const FRIENDBOT = "https://friendbot.stellar.org";

/**
 * Mints the key, funds it and deploys its vault, reporting each step. The
 * template is the example vault: its code and its rules are copied as they are.
 */
export async function createSandbox(
  template: { vault: Addr; rpcUrl: string; xlm: Addr },
  onStep: (step: Step) => void,
): Promise<Sandbox> {
  onStep("key");
  const kp = Keypair.random();

  onStep("fund");
  try {
    const res = await fetch(`${FRIENDBOT}/?addr=${encodeURIComponent(kp.publicKey())}`);
    if (!res.ok) throw new Error(`Friendbot answered ${res.status}`);
  } catch (e) {
    throw new SandboxError("fund", e instanceof Error ? e.message : String(e));
  }

  onStep("vault");
  try {
    const server = new rpc.Server(template.rpcUrl);
    const live = new Contract(template.vault);

    // The example vault's code, so the new vault is the same contract.
    const { entries } = await server.getLedgerEntries(live.getFootprint());
    const entry = entries[0];
    if (!entry) throw new Error("The example vault is not on the network.");
    const wasmHash = entry.val.contractData().val().instance().executable().wasmHash();

    // Its rules, read as they are on chain and handed to the new vault unchanged.
    let account = await server.getAccount(kp.publicKey());
    const read = new TransactionBuilder(account, { fee: "100", networkPassphrase: Networks.TESTNET })
      .addOperation(live.call("rules"))
      .setTimeout(60)
      .build();
    const rulesSim = await server.simulateTransaction(read);
    if (rpc.Api.isSimulationError(rulesSim) || !rulesSim.result) throw new Error("Could not read the example rules.");
    const rules: xdr.ScVal = rulesSim.result.retval;

    account = await server.getAccount(kp.publicKey());
    const raw = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
      .addOperation(
        Operation.createCustomContract({
          address: new Address(kp.publicKey()),
          wasmHash,
          salt: Keypair.random().rawPublicKey(),
          constructorArgs: [new Address(kp.publicKey()).toScVal(), new Address(template.xlm).toScVal(), rules],
        }),
      )
      .setTimeout(120)
      .build();
    const sim = await server.simulateTransaction(raw);
    if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
    const tx = rpc.assembleTransaction(raw, sim).build();
    tx.sign(kp);
    const sent = await server.sendTransaction(tx);
    if (sent.status === "ERROR") throw new Error("The network refused the deployment.");
    const done = await server.pollTransaction(sent.hash, { attempts: 30 });
    if (done.status !== "SUCCESS" || !done.returnValue) throw new Error(`The deployment ended ${done.status}.`);
    const vault = scValToNative(done.returnValue) as Addr;
    return { secret: kp.secret(), owner: kp.publicKey(), vault };
  } catch (e) {
    throw new SandboxError("vault", e instanceof Error ? e.message : String(e));
  }
}
