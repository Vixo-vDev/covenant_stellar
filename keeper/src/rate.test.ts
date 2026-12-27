import { describe, expect, it } from "vitest";
import { borrowRate, type Curve, supplyRate, toBps, utilisation } from "./rate.js";

/**
 * The same vector as contracts/blend_venue/src/rate.rs.
 *
 * Blend TestnetV2 USDC reserve, read over Soroban RPC on Stellar testnet at
 * ledger 6,463,232. If either side is edited without the other, these fail.
 */
const LIVE = {
  bSupply: 2_839_016_418_802n,
  bRate: 1_085_344_120_552n,
  dSupply: 2_636_374_203_080n,
  dRate: 1_107_686_593_757n,
  backstopTake: 1_000_000n,
  curve: {
    rBase: 5_000n,
    rOne: 300_000n,
    rTwo: 1_000_000n,
    rThree: 10_000_000n,
    utilTarget: 7_000_000n,
    irMod: 27_405_726n,
  } satisfies Curve,
};

describe("the keeper's arithmetic matches the contract's", () => {
  const util = utilisation(LIVE.bSupply, LIVE.bRate, LIVE.dSupply, LIVE.dRate);

  it("reproduces the live reserve's utilisation", () => {
    expect(toBps(util)).toBe(9477);
  });

  it("reproduces the supply APY the README publishes", () => {
    expect(toBps(supplyRate(LIVE.curve, util, LIVE.backstopTake))).toBe(3029);
  });

  it("converts bTokens to the underlying the pool holds", () => {
    expect((LIVE.bSupply * LIVE.bRate) / 1_000_000_000_000n / 10_000_000n).toBe(308_130n);
    expect((LIVE.dSupply * LIVE.dRate) / 1_000_000_000_000n / 10_000_000n).toBe(292_027n);
  });

  it("never lets the curve fall as utilisation rises", () => {
    let last = -1n;
    for (let u = 0n; u <= 10_000_000n; u += 100_000n) {
      const r = borrowRate(LIVE.curve, u);
      expect(r >= last).toBe(true);
      last = r;
    }
  });

  it("bites past the 95% kink", () => {
    expect(borrowRate(LIVE.curve, 9_900_000n)).toBeGreaterThan(
      borrowRate(LIVE.curve, 9_400_000n) * 2n,
    );
  });

  it("pays suppliers less than it charges borrowers", () => {
    expect(supplyRate(LIVE.curve, util, LIVE.backstopTake)).toBeLessThan(
      borrowRate(LIVE.curve, util),
    );
  });

  it("does not divide by zero on an empty reserve", () => {
    expect(utilisation(0n, 1_000_000_000_000n, 0n, 1_000_000_000_000n)).toBe(0n);
  });
});
