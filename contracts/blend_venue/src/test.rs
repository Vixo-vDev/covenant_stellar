#![cfg(test)]
//! The adapter against a simulated Blend pool. Written before any fix: the
//! tests that failed are the bugs.
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    Address, Env, Map,
};

// ------------------------------------------------------------ simulated pool
// Enough of Blend v2's surface for the adapter: supply and withdraw through
// `submit`, positions, one reserve at index 0 with a fixed bRate.

#[contracttype]
enum PKey {
    Asset,
    BRate,
    Supply(Address),
}

const B_RATE: i128 = 1_100000000000; // 1.1 underlying per bToken

#[contract]
pub struct MockPool;

#[contractimpl]
impl MockPool {
    pub fn __constructor(env: Env, asset: Address) {
        env.storage().instance().set(&PKey::Asset, &asset);
        env.storage().instance().set(&PKey::BRate, &B_RATE);
    }
    pub fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<Request>,
    ) -> Positions {
        let asset: Address = env.storage().instance().get(&PKey::Asset).unwrap();
        let token = TokenClient::new(&env, &asset);
        let me = env.current_contract_address();
        let k = PKey::Supply(from.clone());
        let mut b: i128 = env.storage().persistent().get(&k).unwrap_or(0);
        for r in requests.iter() {
            if r.request_type == SUPPLY {
                token.transfer(&spender, &me, &r.amount);
                // Blend mints bTokens rounded down on supply.
                b += r.amount * rate::SCALAR_12 / B_RATE;
            } else {
                // Blend burns bTokens rounded up, so a withdrawal never pays out more than it took.
                let burn = (r.amount * rate::SCALAR_12 + B_RATE - 1) / B_RATE;
                assert!(burn <= b, "pool: withdraw over supply");
                b -= burn;
                token.transfer(&me, &to, &r.amount);
            }
        }
        env.storage().persistent().set(&k, &b);
        Self::get_positions(env, from)
    }
    pub fn get_positions(env: Env, address: Address) -> Positions {
        let b: i128 = env
            .storage()
            .persistent()
            .get(&PKey::Supply(address))
            .unwrap_or(0);
        let mut supply = Map::new(&env);
        supply.set(0u32, b);
        Positions {
            liabilities: Map::new(&env),
            collateral: Map::new(&env),
            supply,
        }
    }
    pub fn get_reserve(_env: Env, asset: Address) -> Reserve {
        Reserve {
            asset,
            config: ReserveConfig {
                c_factor: 0,
                decimals: 7,
                enabled: true,
                index: 0,
                l_factor: 0,
                max_util: 9_500000,
                r_base: 100000,
                r_one: 400000,
                r_three: 50_000000,
                r_two: 2_000000,
                reactivity: 0,
                supply_cap: i128::MAX,
                util: 7_500000,
            },
            data: ReserveData {
                b_rate: B_RATE,
                b_supply: 10_000_000_000,
                backstop_credit: 0,
                d_rate: 1_000000000000,
                d_supply: 5_000_000_000,
                ir_mod: 1_0000000,
                last_time: 0,
            },
            scalar: 1_0000000,
        }
    }
    pub fn get_config(env: Env) -> PoolConfig {
        PoolConfig {
            bstop_rate: 2000000,
            max_positions: 4,
            min_collateral: 0,
            oracle: env.current_contract_address(),
            status: 0,
        }
    }
}

struct Fix {
    env: Env,
    token: TokenClient<'static>,
    adapter: BlendVenueClient<'static>,
    adapter_id: Address,
    vault: Address,
}

fn setup() -> Fix {
    let env = Env::default();
    // The depositor here is a plain address standing in for the vault, so its
    // transfer is authorised below the root call, as the vault's would be.
    env.mock_all_auths_allowing_non_root_auth();
    let issuer = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(issuer).address();
    let pool = env.register(MockPool, (asset.clone(),));
    let vault = Address::generate(&env);
    let adapter_id = env.register(BlendVenue, (pool, asset.clone()));
    StellarAssetClient::new(&env, &asset).mint(&vault, &10_000_000_000);
    let token = TokenClient::new(&env, &asset);
    let adapter = BlendVenueClient::new(&env, &adapter_id);
    Fix {
        env,
        token,
        adapter,
        adapter_id,
        vault,
    }
}

// A1. Money goes in and comes back, losing at most rounding, never in the caller's favour.
#[test]
fn a1_supply_and_withdraw_round_trip() {
    let f = setup();
    f.adapter.deposit(&f.vault, &100_0000000);
    let held = f.adapter.balance(&f.vault);
    assert!(
        (1_000_000_000 - 1..=1_000_000_000).contains(&held),
        "balance after supply: {held}"
    );
    f.adapter.withdraw(&f.vault, &held);
    assert!(f.token.balance(&f.vault) >= 10_000_000_000 - 1);
}

// A2. What the adapter reports can always be withdrawn.
#[test]
fn a2_balance_is_always_withdrawable() {
    let f = setup();
    for amount in [1i128, 7, 1_0000000, 123_4567891] {
        f.adapter.deposit(&f.vault, &amount);
        let held = f.adapter.balance(&f.vault);
        // One stroop buys zero bTokens at this rate: Blend's own rounding, kept as dust.
        if held > 0 {
            f.adapter.withdraw(&f.vault, &held);
        }
        assert_eq!(
            f.adapter.balance(&f.vault),
            0,
            "left after withdrawing {held}"
        );
    }
}

// SEC1. Nobody but the depositor can take the adapter's position.
#[test]
fn sec1_a_stranger_cannot_withdraw_the_position_to_itself() {
    let f = setup();
    f.adapter.deposit(&f.vault, &100_0000000);
    let thief = Address::generate(&f.env);
    let held = f.adapter.balance(&f.vault);
    f.env.set_auths(&[]);
    let r = f.adapter.try_withdraw(&thief, &held);
    assert!(r.is_err(), "a stranger withdrew the adapter's position");
    assert_eq!(f.token.balance(&thief), 0);
}

// SEC2. Two depositors each see only their own money.
#[test]
fn sec2_depositors_do_not_see_each_others_money() {
    let f = setup();
    let other = Address::generate(&f.env);
    StellarAssetClient::new(&f.env, &f.token.address).mint(&other, &50_0000000);
    f.adapter.deposit(&f.vault, &100_0000000);
    f.adapter.deposit(&other, &50_0000000);
    assert!(
        f.adapter.balance(&other) <= 50_0000000,
        "other sees {}",
        f.adapter.balance(&other)
    );
    assert!(
        f.adapter.balance(&f.vault) <= 100_0000000,
        "vault sees {}",
        f.adapter.balance(&f.vault)
    );
    let _ = f.adapter_id;
}
