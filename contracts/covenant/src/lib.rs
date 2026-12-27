#![no_std]
//! Covenant — a yield vault whose rules belong to the depositor.
//!
//! A delegated router may move funds between approved venues, but every move is
//! re-checked by this contract against the owner's covenant. The router supplies
//! no numbers: the contract reads yield and utilisation from the venues itself,
//! so a dishonest or compromised router cannot lie its way past a rule.
//!
//! The owner can always withdraw, and can revoke the router in one call.

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractimpl, contracttype, token, vec, Address, Env,
    IntoVal, Symbol, Vec,
};

const BPS: i128 = 10_000;

// ---------------------------------------------------------------- data types

/// The rules the depositor sets. The contract enforces every one of them.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rules {
    /// Only these venues may ever hold this vault's funds.
    pub venues: Vec<Address>,
    /// Most of the vault's total value that may sit in any one venue, in bps.
    pub max_venue_bps: u32,
    /// A move must improve yield by at least this much, in bps.
    pub min_gain_bps: u32,
    /// Refuse any venue whose utilisation is at or above this, in bps.
    /// A highly utilised venue is one you may not be able to exit.
    pub max_util_bps: u32,
    /// Ledgers that must pass between moves, so the router cannot churn fees away.
    pub min_interval: u64,
}

/// The router's permission. Always revocable, always expiring.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Delegation {
    pub router: Address,
    /// Ledger sequence after which the permission is dead.
    pub expires_at: u64,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Owner,
    Token,
    Rules,
    Delegation,
    LastMove,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotOwner = 1,
    NotRouter = 2,
    NoDelegation = 3,
    DelegationExpired = 4,
    VenueNotAllowed = 5,
    ConcentrationExceeded = 6,
    GainTooSmall = 7,
    VenueTooUtilised = 8,
    CooldownActive = 9,
    AmountNotPositive = 10,
    InsufficientIdle = 11,
    InsufficientPosition = 12,
    SameVenue = 13,
    BadRules = 14,
}

// ------------------------------------------------------------ venue contract

/// What Covenant requires of a venue. An adapter wraps a real protocol in this.
#[contractclient(name = "VenueClient")]
pub trait Venue {
    /// Pull `amount` from `from` into the venue, credited to `from`.
    fn deposit(env: Env, from: Address, amount: i128);
    /// Return `amount` of `owner`'s balance to `owner`.
    fn withdraw(env: Env, owner: Address, amount: i128);
    /// What `owner` could redeem right now.
    fn balance(env: Env, owner: Address) -> i128;
    /// Current yield, in bps per year.
    fn apy_bps(env: Env) -> u32;
    /// Share of the venue's funds currently lent out, in bps.
    fn util_bps(env: Env) -> u32;
}

// ------------------------------------------------------------------ contract

#[contract]
pub struct Covenant;

#[contractimpl]
impl Covenant {
    pub fn __constructor(env: Env, owner: Address, token: Address, rules: Rules) {
        // A vault whose cap is zero could never hold anything; reject nonsense up front.
        if rules.max_venue_bps == 0 || rules.max_venue_bps > BPS as u32 {
            panic_err(&env, Error::BadRules);
        }
        if rules.max_util_bps > BPS as u32 {
            panic_err(&env, Error::BadRules);
        }
        let s = env.storage().instance();
        s.set(&Key::Owner, &owner);
        s.set(&Key::Token, &token);
        s.set(&Key::Rules, &rules);
        s.set(&Key::LastMove, &0u64);
    }

    // -------------------------------------------------------- owner's powers

    pub fn deposit(env: Env, amount: i128) -> Result<(), Error> {
        let owner = Self::owner(env.clone());
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        Self::token_client(&env).transfer(&owner, env.current_contract_address(), &amount);
        Ok(())
    }

    /// Withdraw to the owner. Idle funds first, then unwound from venues as needed.
    /// Nothing in this contract can block it: no rule, no router, no expiry.
    pub fn withdraw(env: Env, amount: i128) -> Result<(), Error> {
        let owner = Self::owner(env.clone());
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let me = env.current_contract_address();
        let token = Self::token_client(&env);

        let mut missing = amount - token.balance(&me);
        if missing > 0 {
            for venue in Self::rules(env.clone()).venues.iter() {
                if missing <= 0 {
                    break;
                }
                let v = VenueClient::new(&env, &venue);
                let held = v.balance(&me);
                if held <= 0 {
                    continue;
                }
                let take = if held < missing { held } else { missing };
                v.withdraw(&me, &take);
                missing -= take;
            }
        }
        if missing > 0 {
            return Err(Error::InsufficientIdle);
        }
        token.transfer(&me, &owner, &amount);
        Ok(())
    }

    pub fn delegate(env: Env, router: Address, expires_at: u64) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        env.storage()
            .instance()
            .set(&Key::Delegation, &Delegation { router, expires_at });
        Ok(())
    }

    /// Kill the router's permission immediately.
    pub fn revoke(env: Env) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        env.storage().instance().remove(&Key::Delegation);
        Ok(())
    }

    pub fn set_rules(env: Env, rules: Rules) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        if rules.max_venue_bps == 0
            || rules.max_venue_bps > BPS as u32
            || rules.max_util_bps > BPS as u32
        {
            return Err(Error::BadRules);
        }
        env.storage().instance().set(&Key::Rules, &rules);
        Ok(())
    }

    // ------------------------------------------------------- router's powers

    /// Put idle funds to work in `venue`.
    pub fn invest(env: Env, venue: Address, amount: i128) -> Result<(), Error> {
        Self::require_router(&env)?;
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let rules = Self::rules(env.clone());
        Self::check_allowed(&rules, &venue)?;

        let me = env.current_contract_address();
        if Self::token_client(&env).balance(&me) < amount {
            return Err(Error::InsufficientIdle);
        }

        let v = VenueClient::new(&env, &venue);
        Self::check_exitable(&env, &rules, &v)?;
        Self::check_concentration(&env, &rules, &v, amount)?;

        // Last, because a caller is better served by hearing what is wrong with
        // the move than by hearing that it is early.
        Self::check_cooldown(&env, &rules)?;

        Self::authorise_pull(&env, &venue, amount);
        v.deposit(&me, &amount);
        Self::stamp(&env);
        Ok(())
    }

    /// Bring funds back from `venue` to idle. Always permitted: pulling money
    /// out of a venue cannot breach a rule, and may be how the router obeys one.
    pub fn divest(env: Env, venue: Address, amount: i128) -> Result<(), Error> {
        Self::require_router(&env)?;
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        let me = env.current_contract_address();
        let v = VenueClient::new(&env, &venue);
        if v.balance(&me) < amount {
            return Err(Error::InsufficientPosition);
        }
        v.withdraw(&me, &amount);
        Ok(())
    }

    /// Move funds from one venue to another because the second pays better.
    /// The contract reads both yields itself; the router's opinion is not input.
    pub fn rebalance(env: Env, from: Address, to: Address, amount: i128) -> Result<(), Error> {
        Self::require_router(&env)?;
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        if from == to {
            return Err(Error::SameVenue);
        }
        let rules = Self::rules(env.clone());
        Self::check_allowed(&rules, &to)?;

        let me = env.current_contract_address();
        let src = VenueClient::new(&env, &from);
        let dst = VenueClient::new(&env, &to);

        if src.balance(&me) < amount {
            return Err(Error::InsufficientPosition);
        }

        // The move must be worth making, by the venues' own numbers.
        let gain = dst.apy_bps() as i128 - src.apy_bps() as i128;
        if gain < rules.min_gain_bps as i128 {
            return Err(Error::GainTooSmall);
        }

        Self::check_exitable(&env, &rules, &dst)?;
        Self::check_concentration(&env, &rules, &dst, amount)?;
        Self::check_cooldown(&env, &rules)?;

        src.withdraw(&me, &amount);
        Self::authorise_pull(&env, &to, amount);
        dst.deposit(&me, &amount);
        Self::stamp(&env);
        Ok(())
    }

    // ----------------------------------------------------------------- reads

    pub fn owner(env: Env) -> Address {
        env.storage().instance().get(&Key::Owner).unwrap()
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&Key::Token).unwrap()
    }

    pub fn rules(env: Env) -> Rules {
        env.storage().instance().get(&Key::Rules).unwrap()
    }

    pub fn delegation(env: Env) -> Option<Delegation> {
        env.storage().instance().get(&Key::Delegation)
    }

    pub fn last_move(env: Env) -> u64 {
        env.storage().instance().get(&Key::LastMove).unwrap_or(0)
    }

    /// Idle balance plus everything held across the allowed venues.
    pub fn total(env: Env) -> i128 {
        let me = env.current_contract_address();
        let mut total = Self::token_client(&env).balance(&me);
        for venue in Self::rules(env.clone()).venues.iter() {
            total += VenueClient::new(&env, &venue).balance(&me);
        }
        total
    }

    pub fn position(env: Env, venue: Address) -> i128 {
        VenueClient::new(&env, &venue).balance(&env.current_contract_address())
    }

    // ------------------------------------------------------------- internals

    fn token_client(env: &Env) -> token::Client<'static> {
        token::Client::new(env, &Self::token(env.clone()))
    }

    fn require_router(env: &Env) -> Result<Address, Error> {
        let d: Delegation = env
            .storage()
            .instance()
            .get(&Key::Delegation)
            .ok_or(Error::NoDelegation)?;
        if env.ledger().sequence() as u64 > d.expires_at {
            return Err(Error::DelegationExpired);
        }
        d.router.require_auth();
        Ok(d.router)
    }

    fn check_allowed(rules: &Rules, venue: &Address) -> Result<(), Error> {
        if rules.venues.iter().any(|v| v == *venue) {
            Ok(())
        } else {
            Err(Error::VenueNotAllowed)
        }
    }

    fn check_cooldown(env: &Env, rules: &Rules) -> Result<(), Error> {
        let last = Self::last_move(env.clone());
        if last != 0 && (env.ledger().sequence() as u64) < last + rules.min_interval {
            return Err(Error::CooldownActive);
        }
        Ok(())
    }

    /// Refuse a venue you could not get out of.
    fn check_exitable(env: &Env, rules: &Rules, v: &VenueClient) -> Result<(), Error> {
        let _ = env;
        if v.util_bps() >= rules.max_util_bps {
            return Err(Error::VenueTooUtilised);
        }
        Ok(())
    }

    /// After this move, one venue must not hold more than the owner's cap.
    fn check_concentration(
        env: &Env,
        rules: &Rules,
        v: &VenueClient,
        adding: i128,
    ) -> Result<(), Error> {
        let me = env.current_contract_address();
        let after = v.balance(&me) + adding;
        let cap = Self::total(env.clone()) * rules.max_venue_bps as i128 / BPS;
        if after > cap {
            return Err(Error::ConcentrationExceeded);
        }
        Ok(())
    }

    /// A venue pulls funds with `token.transfer(vault, venue, amount)`. Soroban
    /// requires the vault to authorise that nested call explicitly, and this
    /// authorisation is for exactly that transfer and nothing else.
    fn authorise_pull(env: &Env, venue: &Address, amount: i128) {
        let me = env.current_contract_address();
        env.authorize_as_current_contract(vec![
            env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: Self::token(env.clone()),
                    fn_name: Symbol::new(env, "transfer"),
                    args: (me, venue.clone(), amount).into_val(env),
                },
                sub_invocations: vec![env],
            }),
        ]);
    }

    fn stamp(env: &Env) {
        env.storage()
            .instance()
            .set(&Key::LastMove, &(env.ledger().sequence() as u64));
    }
}

fn panic_err(env: &Env, e: Error) -> ! {
    soroban_sdk::panic_with_error!(env, e)
}

#[cfg(test)]
mod test;
