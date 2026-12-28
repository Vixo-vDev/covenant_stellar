#![no_std]
//! A venue with a dial on it.
//!
//! Stands in for a lending pool so the covenant's rules can be driven to their
//! edges on a real network: set a yield, set a utilisation, and watch the vault
//! accept or refuse. It is a test instrument, not a yield source — it pays
//! nothing and its numbers are whatever its admin says they are.

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, token, Address, Env};

#[contracttype]
enum Key {
    Token,
    Admin,
    Apy,
    Util,
    Bal(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotEnough = 1,
    AmountNotPositive = 2,
}

#[contract]
pub struct MockVenue;

#[contractimpl]
impl MockVenue {
    pub fn __constructor(env: Env, admin: Address, token: Address, apy_bps: u32, util_bps: u32) {
        let s = env.storage().instance();
        s.set(&Key::Admin, &admin);
        s.set(&Key::Token, &token);
        s.set(&Key::Apy, &apy_bps);
        s.set(&Key::Util, &util_bps);
    }

    pub fn set_apy(env: Env, apy_bps: u32) {
        Self::admin(env.clone()).require_auth();
        env.storage().instance().set(&Key::Apy, &apy_bps);
    }

    pub fn set_util(env: Env, util_bps: u32) {
        Self::admin(env.clone()).require_auth();
        env.storage().instance().set(&Key::Util, &util_bps);
    }

    pub fn deposit(env: Env, from: Address, amount: i128) -> Result<(), Error> {
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let me = env.current_contract_address();
        Self::token_client(&env).transfer(&from, &me, &amount);
        let k = Key::Bal(from);
        let cur: i128 = env.storage().persistent().get(&k).unwrap_or(0);
        env.storage().persistent().set(&k, &(cur + amount));
        Ok(())
    }

    pub fn withdraw(env: Env, owner: Address, amount: i128) -> Result<(), Error> {
        // Only the depositor decides when its money leaves.
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let k = Key::Bal(owner.clone());
        let cur: i128 = env.storage().persistent().get(&k).unwrap_or(0);
        if cur < amount {
            return Err(Error::NotEnough);
        }
        env.storage().persistent().set(&k, &(cur - amount));
        Self::token_client(&env).transfer(&env.current_contract_address(), &owner, &amount);
        Ok(())
    }

    pub fn balance(env: Env, owner: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&Key::Bal(owner))
            .unwrap_or(0)
    }

    pub fn apy_bps(env: Env) -> u32 {
        env.storage().instance().get(&Key::Apy).unwrap()
    }

    pub fn util_bps(env: Env) -> u32 {
        env.storage().instance().get(&Key::Util).unwrap()
    }

    pub fn admin(env: Env) -> Address {
        env.storage().instance().get(&Key::Admin).unwrap()
    }

    fn token_client(env: &Env) -> token::Client<'static> {
        let t: Address = env.storage().instance().get(&Key::Token).unwrap();
        token::Client::new(env, &t)
    }
}

#[cfg(test)]
mod test;
