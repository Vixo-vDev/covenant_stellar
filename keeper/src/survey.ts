/**
 * Reads the live Blend pool and says what Covenant would make of it.
 *
 * Read-only: no keys, no signing, nothing is sent. For each of the pool's four
 * reserves it reports the two numbers the rules turn on, and whether a vault
 * holding that asset, with the default covenant, would be allowed in.
 */

import { readPool } from "./blend.js";
import { decide, type Rules, type VaultState } from "./policy.js";

const RPC = "https://soroban-testnet.stellar.org";
const POOL = "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF";

/** Blend TestnetV2's reserves, by the asset each one lends. */
const RESERVES = [
  { symbol: "XLM", asset: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC" },
  { symbol: "USDC", asset: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU" },
  { symbol: "wETH", asset: "CAZAQB3D7KSLSNOSQKYD2V4JP5V2Y3B4RDJZRLBFCCIXDCTE3WHSY3UE" },
  { symbol: "wBTC", asset: "CAP5AMC2OHNVREO66DFIN6DHJMPOBAJ2KCDDIMFBR7WWJH5RZBFM3UEI" },
];

const DEFAULT_RULES: Rules = {
  venues: [POOL],
  maxVenueBps: 4_000,
  minGainBps: 150,
  maxUtilBps: 9_000,
  minInterval: 100,
};

const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`.padStart(9);
const units = (amount: bigint) =>
  (Number(amount) / 1e7).toLocaleString("en-US", { maximumFractionDigits: 2 }).padStart(16);

console.log(`\nBlend TestnetV2, read live. A vault holding 100 of each asset, with the default`);
console.log(`covenant (cap ${pct(DEFAULT_RULES.maxVenueBps).trim()}, exit ceiling ${pct(DEFAULT_RULES.maxUtilBps).trim()}):\n`);
console.log(`  reserve          supplied        borrowed   lent out  pool max   supply APY   Covenant`);

let ledger = 0;
for (const r of RESERVES) {
  const reading = await readPool({ rpcUrl: RPC, pool: POOL, asset: r.asset });
  ledger = reading.ledger;
  const vault: VaultState = {
    idle: 100_0000000n,
    venues: [{ address: POOL, apyBps: reading.supplyApyBps, utilBps: reading.utilBps, balance: 0n }],
    lastMove: 0,
    ledger: reading.ledger,
  };
  const d = decide(vault, DEFAULT_RULES);
  console.log(
    `  ${r.symbol.padEnd(6)}${units(reading.suppliedUnderlying)}${units(reading.borrowedUnderlying)}` +
      `  ${pct(reading.utilBps)} ${pct(reading.reserve.maxUtilBps)}    ${pct(reading.supplyApyBps)}   ` +
      (d.act ? "would go in" : "stays out"),
  );
}
console.log(`\nledger ${ledger}. "stays out" means lent out past the exit ceiling: you could get in,`);
console.log(`and not back out.\n`);
