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
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, token, vec,
    Address, Env, IntoVal, Symbol, Vec,
};

const BPS: i128 = 10_000;

/// How long the vault keeps itself on the ledger after any action: about 31
/// days of 5-second ledgers. Renewed only when less than 30 days remain.
const KEEP_ALIVE: u32 = 535_680;
const RENEW_BELOW: u32 = KEEP_ALIVE - 17_280;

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
    /// The new rules would drop a venue that still holds the vault's money.
    VenueHasFunds = 15,
}

// -------------------------------------------------------------------- events
// One per change of state, so a keeper or an interface can follow the vault
// without polling every read.

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deposited {
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdrawn {
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Delegated {
    #[topic]
    pub router: Address,
    pub expires_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Revoked {
    pub had_router: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RulesSet {
    pub venues: u32,
    pub max_venue_bps: u32,
    pub max_util_bps: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invested {
    #[topic]
    pub venue: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Divested {
    #[topic]
    pub venue: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rebalanced {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub amount: i128,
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
        // Reject nonsense up front: a zero cap, a ceiling over 100%, a venue twice.
        if let Err(e) = Self::validate(&rules) {
            panic_err(&env, e);
        }
        let s = env.storage().instance();
        s.set(&Key::Owner, &owner);
        s.set(&Key::Token, &token);
        s.set(&Key::Rules, &rules);
        s.set(&Key::LastMove, &0u64);
        Self::keep_alive(&env);
    }

    // -------------------------------------------------------- owner's powers

    pub fn deposit(env: Env, amount: i128) -> Result<(), Error> {
        let owner = Self::owner(env.clone());
        owner.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        Self::token_client(&env).transfer(&owner, env.current_contract_address(), &amount);
        Self::keep_alive(&env);
        Deposited { amount }.publish(&env);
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
                // A venue that cannot answer or cannot pay is skipped, not fatal:
                // one illiquid pool must not lock the owner out of the others.
                let held = match v.try_balance(&me) {
                    Ok(Ok(h)) => h,
                    _ => continue,
                };
                if held <= 0 {
                    continue;
                }
                let take = if held < missing { held } else { missing };
                if let Ok(Ok(())) = v.try_withdraw(&me, &take) {
                    missing -= take;
                }
            }
        }
        if missing > 0 {
            return Err(Error::InsufficientIdle);
        }
        token.transfer(&me, &owner, &amount);
        Self::keep_alive(&env);
        Withdrawn { amount }.publish(&env);
        Ok(())
    }

    pub fn delegate(env: Env, router: Address, expires_at: u64) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        env.storage().instance().set(
            &Key::Delegation,
            &Delegation {
                router: router.clone(),
                expires_at,
            },
        );
        Self::keep_alive(&env);
        Delegated { router, expires_at }.publish(&env);
        Ok(())
    }

    /// Kill the router's permission immediately.
    pub fn revoke(env: Env) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        let had_router = env.storage().instance().has(&Key::Delegation);
        env.storage().instance().remove(&Key::Delegation);
        Self::keep_alive(&env);
        Revoked { had_router }.publish(&env);
        Ok(())
    }

    pub fn set_rules(env: Env, rules: Rules) -> Result<(), Error> {
        Self::owner(env.clone()).require_auth();
        Self::validate(&rules)?;
        // A venue may leave the list only once it is empty. Money in a venue the
        // vault no longer lists would be invisible to `total` and `withdraw`.
        let me = env.current_contract_address();
        for old in Self::rules(env.clone()).venues.iter() {
            if !rules.venues.contains(&old) {
                let held = VenueClient::new(&env, &old).try_balance(&me);
                if !matches!(held, Ok(Ok(0))) {
                    return Err(Error::VenueHasFunds);
                }
            }
        }
        env.storage().instance().set(&Key::Rules, &rules);
        Self::keep_alive(&env);
        RulesSet {
            venues: rules.venues.len(),
            max_venue_bps: rules.max_venue_bps,
            max_util_bps: rules.max_util_bps,
        }
        .publish(&env);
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
        Self::keep_alive(&env);
        Invested { venue, amount }.publish(&env);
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
        Self::keep_alive(&env);
        Divested { venue, amount }.publish(&env);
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
        Self::keep_alive(&env);
        Rebalanced { from, to, amount }.publish(&env);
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

    /// Rules that could never be honoured, refused before they are stored.
    fn validate(rules: &Rules) -> Result<(), Error> {
        if rules.max_venue_bps == 0
            || rules.max_venue_bps > BPS as u32
            || rules.max_util_bps > BPS as u32
        {
            return Err(Error::BadRules);
        }
        // A venue named twice would be counted twice by `total`, inflating the cap.
        for (i, a) in rules.venues.iter().enumerate() {
            for b in rules.venues.iter().skip(i + 1) {
                if a == b {
                    return Err(Error::BadRules);
                }
            }
        }
        Ok(())
    }

    /// Keep the vault's own state on the ledger, so nobody has to restore it.
    fn keep_alive(env: &Env) {
        let to = KEEP_ALIVE.min(env.storage().max_ttl());
        env.storage()
            .instance()
            .extend_ttl(to.saturating_sub(17_280).min(RENEW_BELOW), to);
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
