import { describe, expect, it } from "vitest";
import { decide, type Rules, type VaultState } from "./policy.js";

const SAFE = "CSAFE";
const BETTER = "CBETTER";
const TRAP = "CTRAP";
const OFFLIST = "COFFLIST";

const rules: Rules = {
  venues: [SAFE, BETTER, TRAP],
  maxVenueBps: 4_000,
  minGainBps: 150,
  maxUtilBps: 9_000,
  minInterval: 100,
};

function vault(over: Partial<VaultState> = {}): VaultState {
  return {
    idle: 0n,
    venues: [
      { address: SAFE, apyBps: 500, utilBps: 5_000, balance: 0n },
      { address: BETTER, apyBps: 900, utilBps: 5_000, balance: 0n },
      { address: TRAP, apyBps: 4_000, utilBps: 9_500, balance: 0n },
    ],
    lastMove: 0,
    ledger: 1_000,
    ...over,
  };
}

describe("the keeper proposes only what the contract would accept", () => {
  it("puts idle money to work, up to the cap and no further", () => {
    const d = decide(vault({ idle: 100_000n }), rules);
    expect(d.act).toBe(true);
    if (!d.act) return;
    expect(d.move.kind).toBe("invest");
    expect(d.move.amount).toBe(40_000n); // 40% of 100,000
    expect("to" in d.move && d.move.to).toBe(BETTER); // the best exitable venue
  });

  it("will not enter the best-paying venue if it could not get out", () => {
    const d = decide(vault({ idle: 100_000n }), rules);
    if (!d.act) throw new Error("expected a move");
    // TRAP pays 40%, four times BETTER, and is skipped for being at 95%.
    expect("to" in d.move && d.move.to).not.toBe(TRAP);
  });

  it("refuses everything when no venue is exitable", () => {
    const shut = vault({ idle: 100_000n });
    shut.venues = shut.venues.map((v) => ({ ...v, utilBps: 9_900 }));
    const d = decide(shut, rules);
    expect(d.act).toBe(false);
  });

  it("ignores a venue that is not on the owner's list", () => {
    const v = vault({ idle: 100_000n });
    v.venues.push({ address: OFFLIST, apyBps: 9_999, utilBps: 0, balance: 0n });
    const d = decide(v, rules);
    if (!d.act) throw new Error("expected a move");
    expect("to" in d.move && d.move.to).toBe(BETTER);
  });

  it("waits out the cooldown", () => {
    const d = decide(vault({ idle: 100_000n, lastMove: 950, ledger: 1_000 }), rules);
    expect(d.act).toBe(false);
    if (d.act) return;
    expect(d.reason).toContain("cooldown");
  });

  it("moves from the worst venue to the best when the gain is worth it", () => {
    const v = vault();
    v.venues[0]!.balance = 30_000n;
    const d = decide(v, rules);
    expect(d.act).toBe(true);
    if (!d.act) return;
    expect(d.move.kind).toBe("rebalance");
    expect("from" in d.move && d.move.from).toBe(SAFE);
    expect("to" in d.move && d.move.to).toBe(BETTER);
  });

  it("stays put when the gain is under the owner's minimum", () => {
    const v = vault();
    v.venues[0]!.balance = 30_000n;
    v.venues[1]!.apyBps = 600; // only 100 bps better, 150 required
    const d = decide(v, rules);
    expect(d.act).toBe(false);
    if (d.act) return;
    expect(d.reason).toContain("gain");
  });

  it("never proposes a move that would breach the cap", () => {
    const v = vault();
    v.venues[0]!.balance = 60_000n;
    v.venues[1]!.balance = 40_000n; // already at 40% of 100,000
    const d = decide(v, rules);
    expect(d.act).toBe(false);
    if (d.act) return;
    expect(d.reason).toContain("cap");
  });
});
