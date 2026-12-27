/**
 * Blend's rate curve, mirrored from contracts/blend_venue/src/rate.rs.
 *
 * The keeper and the contract must agree on every number, or the keeper will
 * propose moves the contract then rejects. rate.test.ts pins both to the same
 * vectors, read from the live reserve.
 */

export const SCALAR_7 = 10_000_000n;
export const SCALAR_12 = 1_000_000_000_000n;
export const UTIL_95 = 9_500_000n;

export interface Curve {
  rBase: bigint;
  rOne: bigint;
  rTwo: bigint;
  rThree: bigint;
  /** Target utilisation, 7 decimals. The first kink. */
  utilTarget: bigint;
  /** The reserve's own rate modifier, 7 decimals. */
  irMod: bigint;
}

/** Share of supplied funds currently lent out, 7 decimals. */
export function utilisation(
  bSupply: bigint,
  bRate: bigint,
  dSupply: bigint,
  dRate: bigint,
): bigint {
  const supplied = (bSupply * bRate) / SCALAR_12;
  if (supplied <= 0n) return 0n;
  const borrowed = (dSupply * dRate) / SCALAR_12;
  return (borrowed * SCALAR_7) / supplied;
}

/** Three slopes, two kinks, then the reserve's modifier. */
export function borrowRate(c: Curve, util: bigint): bigint {
  let base: bigint;
  if (util <= c.utilTarget) {
    base = c.rBase + (c.utilTarget === 0n ? 0n : (c.rOne * util) / c.utilTarget);
  } else if (util <= UTIL_95) {
    const span = UTIL_95 - c.utilTarget;
    base = c.rBase + c.rOne + (span === 0n ? 0n : (c.rTwo * (util - c.utilTarget)) / span);
  } else {
    const span = SCALAR_7 - UTIL_95;
    const over = util - UTIL_95 < span ? util - UTIL_95 : span;
    base = c.rBase + c.rOne + c.rTwo + (c.rThree * over) / span;
  }
  return (base * c.irMod) / SCALAR_7;
}

/** What a supplier earns, after the backstop's cut. */
export function supplyRate(c: Curve, util: bigint, backstopTake: bigint): bigint {
  const gross = (borrowRate(c, util) * util) / SCALAR_7;
  return (gross * (SCALAR_7 - backstopTake)) / SCALAR_7;
}

export function toBps(rate7dp: bigint): number {
  return Number((rate7dp * 10_000n) / SCALAR_7);
}

export function bTokensToUnderlying(bTokens: bigint, bRate: bigint): bigint {
  return (bTokens * bRate) / SCALAR_12;
}
