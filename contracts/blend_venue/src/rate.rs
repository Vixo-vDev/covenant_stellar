//! Blend's interest-rate curve, over a reserve's own published parameters.
//!
//! Kept as pure arithmetic so it can be tested against figures read from the
//! live pool without a network or a ledger. Every input here comes from the
//! reserve itself; nothing is supplied by a caller.

/// Blend fixed-point scalar for rates and utilisation: 7 decimals.
pub const SCALAR_7: i128 = 1_0000000;
/// `b_rate` and `d_rate` carry 12 decimals.
pub const SCALAR_12: i128 = 1_000000000000;
/// Blend's second kink, fixed at 95% utilisation.
pub const UTIL_95: i128 = 9_500000;

/// The parameters a reserve publishes about its own rate curve.
#[derive(Clone, Copy, Debug)]
pub struct Curve {
    pub r_base: i128,
    pub r_one: i128,
    pub r_two: i128,
    pub r_three: i128,
    /// Target utilisation, 7 decimals. The first kink.
    pub util_target: i128,
    /// The reserve's own rate modifier, 7 decimals.
    pub ir_mod: i128,
}

/// Share of supplied funds currently lent out, in 7-decimal fixed point.
///
/// Both sides are converted from protocol tokens to underlying first, because
/// bTokens and dTokens accrue at different rates.
pub fn utilisation(b_supply: i128, b_rate: i128, d_supply: i128, d_rate: i128) -> i128 {
    let supplied = b_supply.saturating_mul(b_rate) / SCALAR_12;
    if supplied <= 0 {
        return 0;
    }
    let borrowed = d_supply.saturating_mul(d_rate) / SCALAR_12;
    borrowed.saturating_mul(SCALAR_7) / supplied
}

/// The borrow rate at a given utilisation: three slopes, two kinks, then the
/// reserve's modifier.
pub fn borrow_rate(c: &Curve, util: i128) -> i128 {
    let base = if util <= c.util_target {
        let on_slope = if c.util_target == 0 {
            0
        } else {
            c.r_one.saturating_mul(util) / c.util_target
        };
        c.r_base + on_slope
    } else if util <= UTIL_95 {
        let span = UTIL_95 - c.util_target;
        let on_slope = if span == 0 {
            0
        } else {
            c.r_two.saturating_mul(util - c.util_target) / span
        };
        c.r_base + c.r_one + on_slope
    } else {
        let span = SCALAR_7 - UTIL_95;
        let over = (util - UTIL_95).min(span);
        let on_slope = c.r_three.saturating_mul(over) / span;
        c.r_base + c.r_one + c.r_two + on_slope
    };
    base.saturating_mul(c.ir_mod) / SCALAR_7
}

/// What a supplier earns: the borrow rate, shared across all supplied funds,
/// less the backstop's cut.
///
/// `backstop_take` is the pool's `bstop_rate`, 7 decimals.
pub fn supply_rate(c: &Curve, util: i128, backstop_take: i128) -> i128 {
    let gross = borrow_rate(c, util).saturating_mul(util) / SCALAR_7;
    gross.saturating_mul(SCALAR_7 - backstop_take) / SCALAR_7
}

/// A 7-decimal rate as basis points, which is what Covenant's rules speak in.
pub fn to_bps(rate_7dp: i128) -> u32 {
    let bps = rate_7dp.saturating_mul(10_000) / SCALAR_7;
    bps.clamp(0, u32::MAX as i128) as u32
}

/// Underlying amount behind a quantity of bTokens.
pub fn b_tokens_to_underlying(b_tokens: i128, b_rate: i128) -> i128 {
    b_tokens.saturating_mul(b_rate) / SCALAR_12
}

/// bTokens needed to withdraw a given underlying amount, rounded up so a
/// withdrawal never comes up short by one stroop.
pub fn underlying_to_b_tokens(underlying: i128, b_rate: i128) -> i128 {
    if b_rate <= 0 {
        return 0;
    }
    (underlying.saturating_mul(SCALAR_12) + b_rate - 1) / b_rate
}

#[cfg(test)]
mod test {
    use super::*;

    /// The live Blend TestnetV2 USDC reserve, read over Soroban RPC on Stellar
    /// **testnet** at ledger 6,463,232. keeper/src/rate.test.ts pins the
    /// TypeScript side to this same vector, so the two cannot drift apart.
    fn live() -> (i128, i128, i128, i128, Curve) {
        (
            2_839_016_418_802, // b_supply
            1_085_344_120_552, // b_rate
            2_636_374_203_080, // d_supply
            1_107_686_593_757, // d_rate
            Curve {
                r_base: 5_000,
                r_one: 300_000,
                r_two: 1_000_000,
                r_three: 10_000_000,
                util_target: 7_000_000,
                ir_mod: 27_405_726,
            },
        )
    }

    #[test]
    fn utilisation_matches_the_live_reserve() {
        let (bs, br, ds, dr, _) = live();
        let u = utilisation(bs, br, ds, dr);
        // 94.77%, the figure that justifies the exit-liquidity rule.
        assert!((9_470_000..=9_480_000).contains(&u), "got {}", u);
    }

    #[test]
    fn supplied_and_borrowed_convert_to_the_expected_underlying() {
        let (bs, br, ds, dr, _) = live();
        assert_eq!(b_tokens_to_underlying(bs, br) / SCALAR_7, 308_130);
        assert_eq!(b_tokens_to_underlying(ds, dr) / SCALAR_7, 292_027);
    }

    #[test]
    fn the_curve_climbs_and_never_falls() {
        let (_, _, _, _, c) = live();
        let mut last = -1;
        for u in (0..=SCALAR_7).step_by(100_000) {
            let r = borrow_rate(&c, u);
            assert!(r >= last, "rate fell at util {}", u);
            last = r;
        }
    }

    #[test]
    fn the_third_slope_is_the_steep_one() {
        let (_, _, _, _, c) = live();
        let below = borrow_rate(&c, 9_400_000);
        let above = borrow_rate(&c, 9_900_000);
        assert!(
            above > below * 2,
            "past 95% the rate must bite: {} -> {}",
            below,
            above
        );
    }

    /// The figure the README cites, recomputed from the reserve's own state.
    #[test]
    fn supply_apy_is_the_figure_we_publish() {
        let (bs, br, ds, dr, c) = live();
        let u = utilisation(bs, br, ds, dr);
        assert_eq!(to_bps(supply_rate(&c, u, 1_000_000)), 3029);
        assert_eq!(to_bps(u), 9477);
    }

    #[test]
    fn suppliers_earn_less_than_borrowers_pay() {
        let (bs, br, ds, dr, c) = live();
        let u = utilisation(bs, br, ds, dr);
        let borrow = borrow_rate(&c, u);
        let supply = supply_rate(&c, u, 1_000_000); // bstop_rate from get_config
        assert!(
            supply < borrow,
            "supply {} must be under borrow {}",
            supply,
            borrow
        );
        assert!(supply > 0);
    }

    #[test]
    fn an_empty_reserve_is_not_a_division_by_zero() {
        assert_eq!(utilisation(0, SCALAR_12, 0, SCALAR_12), 0);
        let c = Curve {
            r_base: 0,
            r_one: 0,
            r_two: 0,
            r_three: 0,
            util_target: 0,
            ir_mod: SCALAR_7,
        };
        assert_eq!(borrow_rate(&c, 0), 0);
    }

    #[test]
    fn withdrawing_rounds_in_the_vaults_favour() {
        let b_rate = 1_085_290_870_587;
        let want = 1_0000000;
        let b = underlying_to_b_tokens(want, b_rate);
        assert!(
            b_tokens_to_underlying(b, b_rate) >= want,
            "a withdrawal must not fall short"
        );
    }
}
