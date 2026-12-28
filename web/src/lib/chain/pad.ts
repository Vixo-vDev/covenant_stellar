import type { SorobanDataBuilder } from "@stellar/stellar-sdk";

/**
 * Simulation measures a call against the ledger as it stood a few seconds ago.
 * A lending pool accrues interest every ledger, so by the time the transaction
 * lands it can write a little more than was measured (on testnet: 1,612 bytes
 * against 1,584 simulated, for a full withdrawal from Blend), and a transaction
 * that writes one byte over its budget fails and still costs its fee.
 *
 * This widens the budget the simulation returned, in place, before assembly.
 * The extra fee is a fraction of a cent of XLM; an unspent budget is refunded.
 */
export function padResources(sim: { transactionData: SorobanDataBuilder; minResourceFee: string }): void {
  const r = sim.transactionData.build().resources();
  const instructions = Math.ceil(r.instructions() * 1.2);
  const read = r.diskReadBytes() + Math.max(1_024, Math.ceil(r.diskReadBytes() * 0.2));
  const write = r.writeBytes() + Math.max(1_024, Math.ceil(r.writeBytes() * 0.2));
  // Fees are linear in these resources, so the same proportion, plus a floor,
  // covers what was added.
  const fee = (BigInt(sim.minResourceFee) * 3n) / 2n + 100_000n;
  sim.transactionData.setResources(instructions, read, write).setResourceFee(fee);
  sim.minResourceFee = fee.toString();
}
