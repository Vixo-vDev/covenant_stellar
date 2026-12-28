import { describe, it, expect } from "vitest";
import { SorobanDataBuilder } from "@stellar/stellar-sdk";
import { padResources } from "./pad.js";

// Found on testnet: simulation measured 1,584 write bytes for a full withdrawal from
// Blend, and the ledger needed 1,612, because interest accrued between the two.
describe("K8 · resources leave room for a pool that moves between simulation and the ledger", () => {
  it("adds room above what the simulation measured", () => {
    const sim = { transactionData: new SorobanDataBuilder().setResources(1_000_000, 2_000, 1_584), minResourceFee: "17000" };
    padResources(sim);
    const r = sim.transactionData.build().resources();
    expect(r.writeBytes()).toBeGreaterThanOrEqual(1_612);
    expect(r.diskReadBytes()).toBeGreaterThan(2_000);
    expect(r.instructions()).toBeGreaterThan(1_000_000);
    expect(BigInt(sim.minResourceFee)).toBeGreaterThan(17_000n);
  });
});
