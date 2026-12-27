/**
 * Reads the live Blend pool and says what Covenant would make of it.
 *
 * Read-only: no keys, no signing, nothing is sent. Run it against testnet or
 * mainnet and it reports the two numbers the rules turn on, and whether a
 * vault with the default covenant would be allowed in at all.
 */

import { readPool } from "./blend.js";
import { decide, type Rules, type VaultState } from "./policy.js";

const TESTNET = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  pool: "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF",
  asset: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
  label: "Blend TestnetV2 · USDC",
};

const DEFAULT_RULES: Rules = {
  venues: [TESTNET.pool],
  maxVenueBps: 4_000,
  minGainBps: 150,
  maxUtilBps: 9_000,
  minInterval: 100,
};

function pct(bps: number) {
  return `${(bps / 100).toFixed(2)}%`;
}

function usdc(amount: bigint) {
  return (Number(amount) / 1e7).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const reading = await readPool(TESTNET);

console.log(`\n${TESTNET.label}`);
console.log(`ledger ${reading.ledger}\n`);
console.log(`  supplied        ${usdc(reading.suppliedUnderlying)} USDC`);
console.log(`  borrowed        ${usdc(reading.borrowedUnderlying)} USDC`);
console.log(`  utilisation     ${pct(reading.utilBps)}`);
console.log(`  pool's ceiling  ${pct(reading.reserve.maxUtilBps)}`);
console.log(`  supply APY      ${pct(reading.supplyApyBps)}\n`);

const vault: VaultState = {
  idle: 100_0000000n, // 100 USDC waiting to be put to work
  venues: [
    {
      address: TESTNET.pool,
      apyBps: reading.supplyApyBps,
      utilBps: reading.utilBps,
      balance: 0n,
    },
  ],
  lastMove: 0,
  ledger: reading.ledger,
};

const d = decide(vault, DEFAULT_RULES);
console.log(`A vault holding 100 USDC, with the default covenant`);
console.log(`(cap ${pct(DEFAULT_RULES.maxVenueBps)}, exit ceiling ${pct(DEFAULT_RULES.maxUtilBps)}):\n`);

if (d.act) {
  console.log(`  would ${d.move.kind}: ${d.move.reason}`);
} else {
  console.log(`  would stay put — ${d.reason}`);
}
console.log();
