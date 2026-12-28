#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient, Address, Env};

// M1. Only the depositor decides when its money leaves the venue.
#[test]
fn m1_a_stranger_cannot_force_a_depositors_money_out() {
    let env = Env::default();
    env.mock_all_auths_allowing_non_root_auth();
    let admin = Address::generate(&env);
    let vault = Address::generate(&env);
    let asset = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();
    StellarAssetClient::new(&env, &asset).mint(&vault, &1_000);
    let venue = MockVenueClient::new(
        &env,
        &env.register(MockVenue, (admin, asset, 500u32, 5_000u32)),
    );
    venue.deposit(&vault, &1_000);
    env.set_auths(&[]);
    assert!(
        venue.try_withdraw(&vault, &1_000).is_err(),
        "anyone can pull the depositor's money out"
    );
    assert_eq!(venue.balance(&vault), 1_000);
}
