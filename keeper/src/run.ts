/**
 * The keeper, running.
 *
 * Reads the vault, reads every venue it is allowed to use, decides, and acts.
 * One pass by default; --watch to keep going.
 *
 *   KEEPER_SECRET=S... VAULT=C... npm run keep
 *   KEEPER_SECRET=S... VAULT=C... npm run keep -- --watch
 *   KEEPER_SECRET=S... VAULT=C... npm run keep -- --dry-run
 *
 * The secret this holds is the router's, never the owner's. It cannot withdraw,
 * cannot change the rules, and cannot reach a venue the owner did not approve —
 * not because this file is careful, but because the contract refuses it.
 */

import { Address, Contract, Keypair, Networks, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import { decide, type VaultState, type VenueState } from "./policy.js";
import { keyProblem } from "./guard.js";
import { VaultClient } from "./vault.js";

const RPC = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";
const PASS = (process.env.NETWORK_PASSPHRASE ?? Networks.TESTNET) as Networks;
const SECRET = process.env.KEEPER_SECRET;
const VAULT = process.env.VAULT;
const WATCH = process.argv.includes("--watch");
const DRY = process.argv.includes("--dry-run");
const EVERY = Number(process.env.INTERVAL_SECONDS ?? 30);

if (!SECRET || !VAULT) {
  console.error("set KEEPER_SECRET and VAULT");
  process.exit(1);
}

const keypair = Keypair.fromSecret(SECRET);
const client = new VaultClient(VAULT, keypair, RPC, PASS);
const server = new rpc.Server(RPC);

/** Reads a venue's own numbers. The keeper never invents them either. */
async function readVenue(venue: string, vault: string): Promise<VenueState> {
  const account = await server.getAccount(keypair.publicKey());
  const ask = async (fn: string, args: ReturnType<typeof Address.prototype.toScVal>[] = []) => {
    const tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: PASS })
      .addOperation(new Contract(venue).call(fn, ...args))
      .setTimeout(60)
      .build();
    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(`${venue} ${fn}: ${sim.error}`);
    return scValToNative(sim.result!.retval);
  };
  const [apy, util, balance] = await Promise.all([
    ask("apy_bps"),
    ask("util_bps"),
    ask("balance", [new Address(vault).toScVal()]),
  ]);
  return { address: venue, apyBps: Number(apy), utilBps: Number(util), balance: BigInt(balance) };
}

function short(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

function xlm(stroops: bigint) {
  return (Number(stroops) / 1e7).toLocaleString("en-US", { maximumFractionDigits: 4 });
}

async function pass() {
  const rules = await client.rules();
  const [total, lastMove, ledger, delegation] = await Promise.all([
    client.total(),
    client.lastMove(),
    client.ledger(),
    client.delegation(),
  ]);
  const venues = await Promise.all(rules.venues.map((v) => readVenue(v, VAULT!)));
  const invested = venues.reduce((s, v) => s + v.balance, 0n);

  const state: VaultState = {
    idle: BigInt(total) - invested,
    venues,
    lastMove: Number(lastMove),
    ledger,
    delegation,
  };

  console.log(`\nledger ${ledger} · vault ${short(VAULT!)} · ${xlm(BigInt(total))} XLM`);
  console.log(`  idle ${xlm(state.idle)}`);
  for (const v of venues) {
    const shut = v.utilBps >= rules.maxUtilBps ? "  (above your exit ceiling)" : "";
    console.log(
      `  ${short(v.address)}  ${(v.apyBps / 100).toFixed(2).padStart(8)}% apy` +
        `  ${(v.utilBps / 100).toFixed(2).padStart(6)}% util` +
        `  holding ${xlm(v.balance)}${shut}`,
    );
  }

  const d = decide(state, rules);
  if (!d.act) {
    console.log(`  → stay put: ${d.reason}`);
    return;
  }
  console.log(`  → ${d.move.kind}: ${d.move.reason}`);

  if (DRY) {
    console.log("  (dry run, nothing sent)");
    return;
  }

  const out = await client.execute(d.move);
  if (out.ok) {
    console.log(`  ✓ https://stellar.expert/explorer/testnet/tx/${out.hash}`);
  } else {
    // A refusal here means the keeper and the contract disagree. The contract
    // is right; this is worth seeing rather than retrying.
    console.log(`  ✗ refused: #${out.errorCode} ${out.errorName ?? out.message}`);
  }
}

console.log(`keeper ${short(keypair.publicKey())} on ${RPC}`);
{
  const [owner, delegation, ledger] = await Promise.all([client.owner(), client.delegation(), client.ledger()]);
  const problem = keyProblem({ me: keypair.publicKey(), owner, delegation, ledger });
  if (problem) {
    console.error(`refusing to start: ${problem}`);
    process.exit(1);
  }
}
if (DRY) console.log("dry run: it will decide, but send nothing");

await pass();
while (WATCH) {
  await new Promise((r) => setTimeout(r, EVERY * 1000));
  await pass().catch((e) => console.error("  !", e instanceof Error ? e.message : e));
}
