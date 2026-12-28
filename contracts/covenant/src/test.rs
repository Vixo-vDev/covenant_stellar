#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env,
};

// --------------------------------------------------------------- mock venue
// Stands in for a lending pool. Tests set its yield and utilisation directly so
// every rule can be driven to its edge.

#[contracttype]
enum VKey {
    Bal(Address),
    Apy,
    Util,
    Token,
    Frozen,
}

#[contract]
pub struct MockVenue;

#[contractimpl]
impl MockVenue {
    pub fn __constructor(env: Env, token: Address, apy_bps: u32, util_bps: u32) {
        let s = env.storage().instance();
        s.set(&VKey::Token, &token);
        s.set(&VKey::Apy, &apy_bps);
        s.set(&VKey::Util, &util_bps);
    }
    pub fn set_apy(env: Env, apy_bps: u32) {
        env.storage().instance().set(&VKey::Apy, &apy_bps);
    }
    pub fn set_util(env: Env, util_bps: u32) {
        env.storage().instance().set(&VKey::Util, &util_bps);
    }
    pub fn deposit(env: Env, from: Address, amount: i128) {
        let token: Address = env.storage().instance().get(&VKey::Token).unwrap();
        TokenClient::new(&env, &token).transfer(&from, env.current_contract_address(), &amount);
        let k = VKey::Bal(from);
        let cur: i128 = env.storage().persistent().get(&k).unwrap_or(0);
        env.storage().persistent().set(&k, &(cur + amount));
    }
    /// A frozen venue refuses every withdrawal, as a pool with no liquidity would.
    pub fn set_frozen(env: Env, frozen: bool) {
        env.storage().instance().set(&VKey::Frozen, &frozen);
    }
    pub fn withdraw(env: Env, owner: Address, amount: i128) {
        let frozen: bool = env.storage().instance().get(&VKey::Frozen).unwrap_or(false);
        assert!(!frozen, "mock venue: frozen, no liquidity");
        let k = VKey::Bal(owner.clone());
        let cur: i128 = env.storage().persistent().get(&k).unwrap_or(0);
        assert!(cur >= amount, "mock venue: withdraw over balance");
        env.storage().persistent().set(&k, &(cur - amount));
        let token: Address = env.storage().instance().get(&VKey::Token).unwrap();
        TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &owner, &amount);
    }
    pub fn balance(env: Env, owner: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&VKey::Bal(owner))
            .unwrap_or(0)
    }
    pub fn apy_bps(env: Env) -> u32 {
        env.storage().instance().get(&VKey::Apy).unwrap()
    }
    pub fn util_bps(env: Env) -> u32 {
        env.storage().instance().get(&VKey::Util).unwrap()
    }
}

// -------------------------------------------------------------------- setup

struct Fix {
    env: Env,
    owner: Address,
    router: Address,
    stranger: Address,
    token: TokenClient<'static>,
    vault: CovenantClient<'static>,
    vault_id: Address,
    safe: Address,   // 500 bps apy, 5000 bps util
    better: Address, // 900 bps apy, 5000 bps util
    evil: Address,   // not on the allowlist
}

const CAP_BPS: u32 = 4_000; // no more than 40% in one venue
const MIN_GAIN: u32 = 150; // 1.5 points of improvement
const MAX_UTIL: u32 = 9_000;
const INTERVAL: u32 = 100;

fn setup() -> Fix {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_sequence_number(1_000);

    let owner = Address::generate(&env);
    let router = Address::generate(&env);
    let stranger = Address::generate(&env);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer.clone());
    let token_id = sac.address();
    let token = TokenClient::new(&env, &token_id);

    let mk =
        |apy: u32, util: u32| -> Address { env.register(MockVenue, (token_id.clone(), apy, util)) };
    let safe = mk(500, 5_000);
    let better = mk(900, 5_000);
    let evil = mk(5_000, 5_000);

    let rules = Rules {
        venues: vec![&env, safe.clone(), better.clone()],
        max_venue_bps: CAP_BPS,
        min_gain_bps: MIN_GAIN,
        max_util_bps: MAX_UTIL,
        min_interval: INTERVAL as u64,
    };
    let vault_id = env.register(Covenant, (owner.clone(), token_id.clone(), rules));
    let vault = CovenantClient::new(&env, &vault_id);

    StellarAssetClient::new(&env, &token_id).mint(&owner, &1_000_000);

    Fix {
        env,
        owner,
        router,
        stranger,
        token,
        vault,
        vault_id,
        safe,
        better,
        evil,
    }
}

fn funded() -> Fix {
    let f = setup();
    f.vault.deposit(&100_000);
    f.vault
        .delegate(&f.router, &(f.env.ledger().sequence() as u64 + 10_000));
    f
}

// ------------------------------------------------------------- happy path

#[test]
fn deposit_and_withdraw_round_trip() {
    let f = setup();
    f.vault.deposit(&50_000);
    assert_eq!(f.token.balance(&f.vault_id), 50_000);
    f.vault.withdraw(&50_000);
    assert_eq!(f.token.balance(&f.owner), 1_000_000);
}

#[test]
fn router_can_invest_within_the_cap() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000); // exactly 40% of 100,000
    assert_eq!(f.vault.position(&f.safe), 40_000);
    assert_eq!(f.vault.total(), 100_000);
}

#[test]
fn router_can_move_to_a_better_venue() {
    let f = funded();
    f.vault.invest(&f.safe, &30_000);
    f.env.ledger().set_sequence_number(1_000 + INTERVAL);
    f.vault.rebalance(&f.safe, &f.better, &30_000); // 500 -> 900 bps, gain 400
    assert_eq!(f.vault.position(&f.safe), 0);
    assert_eq!(f.vault.position(&f.better), 30_000);
}

#[test]
fn owner_withdraws_by_unwinding_venues() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    assert_eq!(f.token.balance(&f.vault_id), 60_000);
    // More than idle: the vault must pull from the venue by itself.
    f.vault.withdraw(&80_000);
    assert_eq!(f.token.balance(&f.owner), 980_000);
    // 40,000 was invested and only 20,000 was needed, so 20,000 stays at work.
    assert_eq!(f.vault.position(&f.safe), 20_000);
    assert_eq!(f.vault.total(), 20_000);
}

// ------------------------------------------------------------ attack suite
// Each of these is an attempt to break the covenant. Each must fail.

#[test]
fn attack_router_exceeds_concentration_cap() {
    let f = funded();
    // 40,001 is one stroop over the owner's 40% cap.
    let e = f.vault.try_invest(&f.safe, &40_001);
    assert_eq!(e, Err(Ok(Error::ConcentrationExceeded)));
}

#[test]
fn attack_router_uses_unapproved_venue() {
    let f = funded();
    // The evil venue advertises 50% yield. It is not on the allowlist.
    let e = f.vault.try_invest(&f.evil, &10_000);
    assert_eq!(e, Err(Ok(Error::VenueNotAllowed)));
}

#[test]
fn attack_router_enters_a_venue_it_could_not_exit() {
    let f = funded();
    MockVenueClient::new(&f.env, &f.safe).set_util(&9_500); // above the 90% ceiling
    let e = f.vault.try_invest(&f.safe, &10_000);
    assert_eq!(e, Err(Ok(Error::VenueTooUtilised)));
}

#[test]
fn attack_router_churns_for_a_trivial_gain() {
    let f = funded();
    f.vault.invest(&f.safe, &30_000);
    f.env.ledger().set_sequence_number(1_000 + INTERVAL);
    // Make the destination only 1 point better: under the owner's 1.5 minimum.
    MockVenueClient::new(&f.env, &f.better).set_apy(&600);
    let e = f.vault.try_rebalance(&f.safe, &f.better, &30_000);
    assert_eq!(e, Err(Ok(Error::GainTooSmall)));
}

#[test]
fn attack_router_moves_twice_inside_the_cooldown() {
    let f = funded();
    f.vault.invest(&f.safe, &10_000);
    let e = f.vault.try_invest(&f.safe, &10_000); // same ledger
    assert_eq!(e, Err(Ok(Error::CooldownActive)));
}

#[test]
fn attack_router_tries_to_withdraw_to_itself() {
    let f = funded();
    // `withdraw` demands the owner's authorisation, which the router cannot give.
    f.env.set_auths(&[]);
    let e = f.vault.try_withdraw(&10_000);
    assert!(e.is_err(), "withdraw must require the owner's auth");
}

#[test]
fn attack_stranger_invests() {
    let f = funded();
    // A stranger is not the delegated router, whatever it signs.
    f.vault.delegate(&f.stranger, &0); // expired permission for the stranger
    let e = f.vault.try_invest(&f.safe, &1_000);
    assert_eq!(e, Err(Ok(Error::DelegationExpired)));
}

#[test]
fn attack_router_acts_after_expiry() {
    let f = setup();
    f.vault.deposit(&100_000);
    f.vault
        .delegate(&f.router, &(f.env.ledger().sequence() as u64 + 50));
    f.env.ledger().set_sequence_number(1_000 + 51);
    let e = f.vault.try_invest(&f.safe, &1_000);
    assert_eq!(e, Err(Ok(Error::DelegationExpired)));
}

#[test]
fn attack_router_acts_after_revocation() {
    let f = funded();
    f.vault.revoke();
    let e = f.vault.try_invest(&f.safe, &1_000);
    assert_eq!(e, Err(Ok(Error::NoDelegation)));
}

#[test]
fn attack_router_changes_the_rules() {
    let f = funded();
    // Only the owner may widen a cap; set_rules demands the owner's auth.
    f.env.set_auths(&[]);
    let loose = Rules {
        venues: vec![&f.env, f.evil.clone()],
        max_venue_bps: 10_000,
        min_gain_bps: 0,
        max_util_bps: 10_000,
        min_interval: 0,
    };
    let e = f.vault.try_set_rules(&loose);
    assert!(e.is_err(), "set_rules must require the owner's auth");
}

#[test]
fn attack_router_invests_more_than_the_vault_holds() {
    let f = funded();
    let e = f.vault.try_invest(&f.safe, &500_000);
    assert_eq!(e, Err(Ok(Error::InsufficientIdle)));
}

#[test]
fn attack_router_divests_more_than_the_position() {
    let f = funded();
    f.vault.invest(&f.safe, &10_000);
    let e = f.vault.try_divest(&f.safe, &20_000);
    assert_eq!(e, Err(Ok(Error::InsufficientPosition)));
}

#[test]
fn attack_zero_and_negative_amounts() {
    let f = funded();
    assert_eq!(
        f.vault.try_invest(&f.safe, &0),
        Err(Ok(Error::AmountNotPositive))
    );
    assert_eq!(
        f.vault.try_invest(&f.safe, &-1),
        Err(Ok(Error::AmountNotPositive))
    );
    assert_eq!(f.vault.try_withdraw(&0), Err(Ok(Error::AmountNotPositive)));
}

#[test]
fn attack_rebalance_into_the_same_venue() {
    let f = funded();
    f.vault.invest(&f.safe, &10_000);
    f.env.ledger().set_sequence_number(1_000 + INTERVAL);
    assert_eq!(
        f.vault.try_rebalance(&f.safe, &f.safe, &10_000),
        Err(Ok(Error::SameVenue))
    );
}

// --------------------------------------------------------- owner's guarantee

#[test]
fn owner_withdraws_even_with_a_hostile_router_delegated() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    // The router is live and the funds are in a venue. The owner still gets out.
    f.vault.withdraw(&100_000);
    assert_eq!(f.token.balance(&f.owner), 1_000_000);
    assert_eq!(f.vault.total(), 0);
}

#[test]
fn revocation_is_immediate() {
    let f = funded();
    assert!(f.vault.delegation().is_some());
    f.vault.revoke();
    assert!(f.vault.delegation().is_none());
}

// ------------------------------------------------------------- TDD plan
// Each test below states a promise. They were written before any fix: the ones
// that failed are the bugs the plan set out to find.

use soroban_sdk::testutils::{storage::Instance as _, Events as _};

/// A venue that tries to call back into the vault while it is being paid.
#[contracttype]
enum RKey {
    Vault,
    Token,
}

#[contract]
pub struct ReentrantVenue;

#[contractimpl]
impl ReentrantVenue {
    pub fn __constructor(env: Env, vault: Address, token: Address) {
        env.storage().instance().set(&RKey::Vault, &vault);
        env.storage().instance().set(&RKey::Token, &token);
    }
    pub fn deposit(env: Env, from: Address, amount: i128) {
        let token: Address = env.storage().instance().get(&RKey::Token).unwrap();
        TokenClient::new(&env, &token).transfer(&from, env.current_contract_address(), &amount);
        // Try to move more of the vault's money while the first move is running.
        let vault: Address = env.storage().instance().get(&RKey::Vault).unwrap();
        CovenantClient::new(&env, &vault).invest(&env.current_contract_address(), &amount);
    }
    pub fn withdraw(_env: Env, _owner: Address, _amount: i128) {}
    pub fn balance(_env: Env, _owner: Address) -> i128 {
        0
    }
    pub fn apy_bps(_env: Env) -> u32 {
        5_000
    }
    pub fn util_bps(_env: Env) -> u32 {
        1_000
    }
}

fn rules_with(_f: &Fix, venues: soroban_sdk::Vec<Address>) -> Rules {
    Rules {
        venues,
        max_venue_bps: CAP_BPS,
        min_gain_bps: MIN_GAIN,
        max_util_bps: MAX_UTIL,
        min_interval: INTERVAL as u64,
    }
}

// B1. Taking a venue off the list must not hide the money that is still in it.

#[test]
fn b1_owner_still_withdraws_everything_after_dropping_a_venue_from_the_list() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    // The vault refuses to stop watching a venue that still holds its money...
    let drop = rules_with(&f, vec![&f.env, f.better.clone()]);
    assert_eq!(f.vault.try_set_rules(&drop), Err(Ok(Error::VenueHasFunds)));
    // ...so the owner can still take every stroop out.
    f.vault.withdraw(&100_000);
    assert_eq!(f.token.balance(&f.owner), 1_000_000);
}

#[test]
fn b1_total_still_counts_money_in_a_dropped_venue() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    let _ = f
        .vault
        .try_set_rules(&rules_with(&f, vec![&f.env, f.better.clone()]));
    assert_eq!(f.vault.total(), 100_000);
}

#[test]
fn b1_an_empty_venue_can_leave_the_list() {
    let f = funded();
    f.vault
        .set_rules(&rules_with(&f, vec![&f.env, f.better.clone()]));
    assert_eq!(f.vault.rules().venues.len(), 1);
}

// B2. One venue that cannot pay must not block a withdrawal the rest can cover.

#[test]
fn b2_owner_withdraws_around_a_venue_that_cannot_pay() {
    let f = funded();
    f.vault.invest(&f.safe, &30_000);
    f.env.ledger().set_sequence_number(1_000 + INTERVAL);
    f.vault.invest(&f.better, &30_000);
    MockVenueClient::new(&f.env, &f.safe).set_frozen(&true);
    // Idle 40,000 + better 30,000 = 70,000 is reachable without the frozen venue.
    f.vault.withdraw(&70_000);
    assert_eq!(f.token.balance(&f.owner), 970_000);
    assert_eq!(f.vault.position(&f.safe), 30_000);
}

#[test]
fn b2_withdrawing_more_than_the_reachable_amount_says_so() {
    let f = funded();
    f.vault.invest(&f.safe, &30_000);
    MockVenueClient::new(&f.env, &f.safe).set_frozen(&true);
    assert_eq!(
        f.vault.try_withdraw(&100_000),
        Err(Ok(Error::InsufficientIdle))
    );
    // Nothing moved: the failed attempt left every balance as it was.
    assert_eq!(f.vault.total(), 100_000);
}

// B3. Nonsense rules are refused, including a list that names a venue twice.

#[test]
fn b3_set_rules_refuses_impossible_limits() {
    let f = funded();
    let base = rules_with(&f, vec![&f.env, f.safe.clone()]);
    let mut zero_cap = base.clone();
    zero_cap.max_venue_bps = 0;
    let mut over_cap = base.clone();
    over_cap.max_venue_bps = 10_001;
    let mut over_util = base.clone();
    over_util.max_util_bps = 10_001;
    for bad in [zero_cap, over_cap, over_util] {
        assert_eq!(f.vault.try_set_rules(&bad), Err(Ok(Error::BadRules)));
    }
}

#[test]
fn b3_a_venue_listed_twice_cannot_inflate_the_cap() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    let twice = rules_with(
        &f,
        vec![&f.env, f.safe.clone(), f.safe.clone(), f.better.clone()],
    );
    assert_eq!(f.vault.try_set_rules(&twice), Err(Ok(Error::BadRules)));
    assert_eq!(f.vault.total(), 100_000);
}

// B4. The vault must stay alive on the ledger without anyone having to restore it.

#[test]
fn b4_owner_actions_keep_the_vault_alive_for_a_month() {
    let f = funded();
    f.vault.deposit(&1_000);
    let ttl = f
        .env
        .as_contract(&f.vault_id, || f.env.storage().instance().get_ttl());
    // About 30 days of 5-second ledgers.
    assert!(ttl >= 518_400, "instance TTL is only {ttl} ledgers");
}

// B5, B6. The edges of the cooldown and of the router's term.

#[test]
fn b5_cooldown_ends_exactly_after_the_interval() {
    let f = funded();
    f.vault.invest(&f.safe, &10_000);
    f.env.ledger().set_sequence_number(1_000 + INTERVAL - 1);
    assert_eq!(
        f.vault.try_invest(&f.safe, &10_000),
        Err(Ok(Error::CooldownActive))
    );
    f.env.ledger().set_sequence_number(1_000 + INTERVAL);
    assert_eq!(f.vault.try_invest(&f.safe, &10_000), Ok(Ok(())));
}

#[test]
fn b6_router_may_act_on_its_last_ledger_and_not_after() {
    let f = setup();
    f.vault.deposit(&100_000);
    f.vault.delegate(&f.router, &1_050);
    f.env.ledger().set_sequence_number(1_050);
    assert_eq!(f.vault.try_invest(&f.safe, &1_000), Ok(Ok(())));
    f.env.ledger().set_sequence_number(1_051 + INTERVAL);
    assert_eq!(
        f.vault.try_invest(&f.safe, &1_000),
        Err(Ok(Error::DelegationExpired))
    );
}

// B7. A permission that is already over grants nothing.

#[test]
fn b7_a_delegation_that_already_expired_grants_nothing() {
    let f = setup();
    f.vault.deposit(&100_000);
    f.vault.delegate(&f.router, &999);
    assert_eq!(
        f.vault.try_invest(&f.safe, &1_000),
        Err(Ok(Error::DelegationExpired))
    );
}

// B8. A venue cannot call back into the vault to move more money.

#[test]
fn b8_a_venue_cannot_reenter_the_vault() {
    let f = funded();
    let token_id = f.token.address.clone();
    let evil = f
        .env
        .register(ReentrantVenue, (f.vault_id.clone(), token_id));
    f.vault
        .set_rules(&rules_with(&f, vec![&f.env, f.safe.clone(), evil.clone()]));
    assert!(f.vault.try_invest(&evil, &10_000).is_err());
    assert_eq!(f.token.balance(&f.vault_id), 100_000);
}

// B9. The router can always bring money home from a venue no longer listed.

#[test]
fn b9_router_empties_a_venue_and_then_it_can_leave_the_list() {
    let f = funded();
    f.vault.invest(&f.safe, &40_000);
    f.vault.divest(&f.safe, &40_000);
    f.vault
        .set_rules(&rules_with(&f, vec![&f.env, f.better.clone()]));
    assert_eq!(f.token.balance(&f.vault_id), 100_000);
}

// B10. Every change of state leaves a record the keeper and the interface can read.

#[test]
fn b10_owner_and_router_actions_emit_events() {
    let f = funded();
    // Read right after each call: the test host keeps the last invocation's events.
    let mine = |f: &Fix| {
        f.env
            .events()
            .all()
            .filter_by_contract(&f.vault_id)
            .events()
            .len()
    };
    f.vault.invest(&f.safe, &10_000);
    assert!(mine(&f) >= 1, "invest left no vault event");
    f.vault.withdraw(&1_000);
    assert!(mine(&f) >= 1, "withdraw left no vault event");
    f.vault.revoke();
    assert!(mine(&f) >= 1, "revoke left no vault event");
}

// B11. Whatever the router does, money only ever leaves to the owner.

#[test]
fn b11_random_router_moves_never_lose_or_leak_money() {
    let mut seed: u64 = 0x5eed_c0de;
    let mut next = |n: u64| {
        seed = seed
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        (seed >> 33) % n
    };
    for _round in 0..20 {
        let f = funded();
        let venues = [f.safe.clone(), f.better.clone(), f.evil.clone()];
        let mut ledger = 1_000u32;
        for _step in 0..40 {
            ledger += next(INTERVAL as u64 * 2) as u32;
            f.env.ledger().set_sequence_number(ledger);
            let a = &venues[next(3) as usize];
            let b = &venues[next(3) as usize];
            let amount = next(60_000) as i128 - 5_000;
            match next(5) {
                0 => {
                    let _ = f.vault.try_invest(a, &amount);
                }
                1 => {
                    let _ = f.vault.try_divest(a, &amount);
                }
                2 => {
                    let _ = f.vault.try_rebalance(a, b, &amount);
                }
                3 => MockVenueClient::new(&f.env, a).set_apy(&(next(2_000) as u32)),
                _ => MockVenueClient::new(&f.env, a).set_util(&(next(10_000) as u32)),
            }
            // Conservation: nothing left the owner + vault system.
            assert_eq!(f.token.balance(&f.owner) + f.vault.total(), 1_000_000);
            // The cap holds in every listed venue after every move.
            for v in [&f.safe, &f.better] {
                assert!(f.vault.position(v) * 10_000 <= f.vault.total() * CAP_BPS as i128);
            }
            // Nothing reaches a venue the owner never approved.
            assert_eq!(f.vault.position(&f.evil), 0);
        }
        // And the owner gets everything back at the end.
        f.vault.withdraw(&f.vault.total());
        assert_eq!(f.token.balance(&f.owner), 1_000_000);
    }
}
