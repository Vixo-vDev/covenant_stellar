#![no_std]
//! Blend venue — makes a Blend v2 lending pool look like a Covenant venue.
//!
//! Covenant asks a venue four things: take funds, return funds, say what it
//! holds, and report its yield and utilisation. A Blend pool answers none of
//! those in that shape, so this adapter translates, and derives the two numbers
//! Covenant's rules depend on from the reserve's own published state.

pub mod rate;

use rate::{
    b_tokens_to_underlying, supply_rate, to_bps, underlying_to_b_tokens, utilisation, Curve,
};
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractimpl, contracttype, token, vec, Address, Env,
    IntoVal, Map, Symbol, Vec,
};

/// Blend's supply request. Type 0 supplies, type 1 withdraws.
/// Covenant never borrows, so the collateral variants (2 and 3) are not used:
/// a plain supply has no borrowing power to preserve and is simpler to exit.
const SUPPLY: u32 = 0;
const WITHDRAW: u32 = 1;

#[contracttype]
#[derive(Clone)]
pub struct Request {
    pub request_type: u32,
    pub address: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct Positions {
    pub liabilities: Map<u32, i128>,
    pub collateral: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

#[contracttype]
#[derive(Clone)]
pub struct ReserveConfig {
    pub c_factor: u32,
    pub decimals: u32,
    pub enabled: bool,
    pub index: u32,
    pub l_factor: u32,
    pub max_util: u32,
    pub r_base: u32,
    pub r_one: u32,
    pub r_three: u32,
    pub r_two: u32,
    pub reactivity: u32,
    pub supply_cap: i128,
    pub util: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct ReserveData {
    pub b_rate: i128,
    pub b_supply: i128,
    pub backstop_credit: i128,
    pub d_rate: i128,
    pub d_supply: i128,
    pub ir_mod: i128,
    pub last_time: u64,
}

#[contracttype]
#[derive(Clone)]
pub struct Reserve {
    pub asset: Address,
    pub config: ReserveConfig,
    pub data: ReserveData,
    pub scalar: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct PoolConfig {
    pub bstop_rate: u32,
    pub max_positions: u32,
    pub min_collateral: i128,
    pub oracle: Address,
    pub status: u32,
}

#[contractclient(name = "BlendPoolClient")]
pub trait BlendPool {
    fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<Request>,
    ) -> Positions;
    fn get_positions(env: Env, address: Address) -> Positions;
    fn get_reserve(env: Env, asset: Address) -> Reserve;
    fn get_config(env: Env) -> PoolConfig;
}

#[contracttype]
enum Key {
    Pool,
    Asset,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotEnoughSupplied = 1,
    AmountNotPositive = 2,
}

#[contract]
pub struct BlendVenue;

#[contractimpl]
impl BlendVenue {
    pub fn __constructor(env: Env, pool: Address, asset: Address) {
        let s = env.storage().instance();
        s.set(&Key::Pool, &pool);
        s.set(&Key::Asset, &asset);
    }

    pub fn pool(env: Env) -> Address {
        env.storage().instance().get(&Key::Pool).unwrap()
    }

    pub fn asset(env: Env) -> Address {
        env.storage().instance().get(&Key::Asset).unwrap()
    }

    // ------------------------------------------------- the Covenant venue API

    /// Take `amount` from `from` and supply it to the pool on this adapter's
    /// own behalf. The position belongs to the adapter; Covenant reads it back
    /// through `balance`.
    pub fn deposit(env: Env, from: Address, amount: i128) -> Result<(), Error> {
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let me = env.current_contract_address();
        let asset = Self::asset(env.clone());
        let pool = Self::pool(env.clone());

        // Covenant authorised this transfer before calling us.
        token::Client::new(&env, &asset).transfer(&from, &me, &amount);

        // The pool will pull from us, so authorise exactly that.
        Self::authorise_pool_pull(&env, &asset, &pool, amount);
        BlendPoolClient::new(&env, &pool).submit(
            &me,
            &me,
            &me,
            &vec![
                &env,
                Request { request_type: SUPPLY, address: asset, amount },
            ],
        );
        Ok(())
    }

    /// Withdraw `amount` of underlying from the pool and hand it to `owner`.
    pub fn withdraw(env: Env, owner: Address, amount: i128) -> Result<(), Error> {
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let me = env.current_contract_address();
        if Self::balance(env.clone(), me.clone()) < amount {
            return Err(Error::NotEnoughSupplied);
        }
        let asset = Self::asset(env.clone());
        let pool = Self::pool(env.clone());

        BlendPoolClient::new(&env, &pool).submit(
            &me,
            &me,
            &me,
            &vec![
                &env,
                Request { request_type: WITHDRAW, address: asset.clone(), amount },
            ],
        );
        token::Client::new(&env, &asset).transfer(&me, &owner, &amount);
        Ok(())
    }

    /// Underlying behind this adapter's supplied bTokens. `owner` is accepted
    /// for the venue interface; a pool position belongs to the adapter itself.
    pub fn balance(env: Env, owner: Address) -> i128 {
        let _ = owner;
        let pool = Self::pool(env.clone());
        let client = BlendPoolClient::new(&env, &pool);
        let reserve = client.get_reserve(&Self::asset(env.clone()));
        let positions = client.get_positions(&env.current_contract_address());
        let b_tokens = positions.supply.get(reserve.config.index).unwrap_or(0);
        b_tokens_to_underlying(b_tokens, reserve.data.b_rate)
    }

    /// The reserve's supply rate, in basis points, from its own parameters.
    pub fn apy_bps(env: Env) -> u32 {
        let pool = Self::pool(env.clone());
        let client = BlendPoolClient::new(&env, &pool);
        let r = client.get_reserve(&Self::asset(env.clone()));
        let util = utilisation(r.data.b_supply, r.data.b_rate, r.data.d_supply, r.data.d_rate);
        let curve = Curve {
            r_base: r.config.r_base as i128,
            r_one: r.config.r_one as i128,
            r_two: r.config.r_two as i128,
            r_three: r.config.r_three as i128,
            util_target: r.config.util as i128,
            ir_mod: r.data.ir_mod,
        };
        let backstop_take = client.get_config().bstop_rate as i128;
        to_bps(supply_rate(&curve, util, backstop_take))
    }

    /// Share of the reserve currently lent out, in basis points. This is the
    /// number Covenant's exit-liquidity rule is checked against.
    pub fn util_bps(env: Env) -> u32 {
        let pool = Self::pool(env.clone());
        let r = BlendPoolClient::new(&env, &pool).get_reserve(&Self::asset(env.clone()));
        to_bps(utilisation(
            r.data.b_supply,
            r.data.b_rate,
            r.data.d_supply,
            r.data.d_rate,
        ))
    }

    /// bTokens this adapter holds, for anyone reconciling against the pool.
    pub fn b_tokens(env: Env) -> i128 {
        let pool = Self::pool(env.clone());
        let client = BlendPoolClient::new(&env, &pool);
        let reserve = client.get_reserve(&Self::asset(env.clone()));
        client
            .get_positions(&env.current_contract_address())
            .supply
            .get(reserve.config.index)
            .unwrap_or(0)
    }

    /// bTokens that `amount` of underlying would cost right now.
    pub fn quote_b_tokens(env: Env, amount: i128) -> i128 {
        let pool = Self::pool(env.clone());
        let r = BlendPoolClient::new(&env, &pool).get_reserve(&Self::asset(env.clone()));
        underlying_to_b_tokens(amount, r.data.b_rate)
    }

    fn authorise_pool_pull(env: &Env, asset: &Address, pool: &Address, amount: i128) {
        let me = env.current_contract_address();
        env.authorize_as_current_contract(vec![
            env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: asset.clone(),
                    fn_name: Symbol::new(env, "transfer"),
                    args: (me, pool.clone(), amount).into_val(env),
                },
                sub_invocations: vec![env],
            }),
        ]);
    }
}
