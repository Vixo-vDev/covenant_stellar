---
title: What Covenant is
subtitle: A starting guide for people new to Stellar
file: covenant-01-what-is-covenant.pdf
lang: en
---

## Covenant in one sentence
<!-- keywords: what is covenant, overview, summary, idea, purpose, about, introduction, que es covenant -->

Covenant is a vault on the Stellar network where you set the rules for your money and a smart contract enforces them. An automated assistant, called the router or the bot, moves the funds in search of better yields, but it cannot step outside the limits you set. If a move breaks one of your rules, it simply does not happen.

The central idea is to separate two things that usually go together: who works with your money and who is in charge of it. The bot does the work. You stay in charge.

## The problem it solves
<!-- keywords: problem, why, risk, trust, yield, lending pool, cannot withdraw, liquidity, stuck -->

In decentralised finance there are lending pools that pay interest to the people who deposit in them. Some offer very high yields, but that usually means almost all of the money deposited has already been lent out. If you enter a pool that has lent out 99% of its money, you may see interest on the screen and still be unable to withdraw when you need to.

Handing the work to a bot saves you from watching the markets, but it creates another risk: having to trust that the bot does the right thing. Covenant removes that trust. The bot can be fast and automatic, and the contract still stops it from entering pools you could not leave, putting too much in one place, or moving funds outside what you approved.

## Basic concepts
<!-- keywords: glossary, concepts, vault, owner, venue, pool, router, bot, rules, yield, apy, utilisation, lent out, ledger, basis points -->

**Vault.** Your account inside Covenant: a contract on Stellar that holds your money and your rules. Each vault has a single owner.

**Owner.** The person whose wallet controls the vault. Only the owner can deposit, withdraw, change the rules, delegate a router and revoke it.

**Venue or pool.** A place where money can work and earn a yield, such as a lending pool on Blend, a real protocol on Stellar.

**Yield.** The annual interest a venue offers, shown as a percentage.

**Lent out.** How much of a venue's money is already lent to other people. The higher it is, the less money is left available to withdraw.

**Router or bot.** An address separate from the vault, which the owner allows to move funds between the permitted venues for a limited time. It cannot withdraw or change the rules. Without a router, deposited money stays free in the vault.

**Ledger.** Each block of the Stellar network. One closes about every 5 seconds, and some of Covenant's time limits are measured in ledgers.

**Basis points.** A precise way to express small percentages: 100 basis points equal 1%.

## The six rules
<!-- keywords: six rules, limits, allowlist, cap, concentration, exit ceiling, utilisation, minimum gain, cooldown, expiry, what is the exit ceiling -->

Every vault has six rules. The contract checks all of them on every move the bot makes:

1. **Allowlist.** The bot can only use the venues you chose.
2. **Cap per venue.** Never more than a set share of the total in a single venue. In the example vault it is 40%.
3. **Exit ceiling.** The bot will not enter a venue that has lent out more than a set percentage. In the example vault it is 90%. This rule protects your ability to withdraw.
4. **Minimum gain.** The bot only switches venues if it gains at least a set difference in yield. In the example vault it is 1.5 percentage points, so money is not moved for crumbs.
5. **Gap between moves.** A minimum number of ledgers must pass between one move and the next. In the example vault it is 12 ledgers, about one minute.
6. **Expiry.** The router's permission has an end date. When it arrives, the router can no longer move funds.

## The two promises
<!-- keywords: two promises, guarantees, withdraw always works, revoke instant, safety -->

On top of the rules, Covenant makes two promises that the contract guarantees:

**Your withdrawal always works.** No rule, no router and no expiry can stop the owner from withdrawing their money. A withdrawal first takes what is free in the vault and, if more is needed, takes it out of the venues. The only condition is that the venue has money available to pay out, and that is what the exit ceiling is for.

**Revoking is instant.** When the owner revokes the router, the bot's very next attempt is refused. There is no waiting period. The money stays where it is, and the owner can withdraw it or delegate to another router whenever they like.

## What Covenant is not
<!-- keywords: not a bank, not financial advice, testnet, not audited, experimental, risks, disclaimer -->

Covenant is experimental software that currently runs on Stellar's test network (testnet). This means:

- Only test funds are used, and they have no monetary value.
- The code has not been audited by a third party.
- It is not a bank, a brokerage or a financial adviser, and nothing in Covenant is financial advice.
- Yields come from third-party contracts, such as Blend, and can change at any time.

It was built for the Stellar Hacks: Full Orbit hackathon in December 2026 and is published under the MIT open-source licence.

## What it costs
<!-- keywords: cost, fees, price, how much, commission, network fee -->

Covenant charges no fees: none for use, none on yield and none on withdrawal. You keep every point of yield.

The only cost is the Stellar network fee for each transaction, which is usually less than one US cent. On testnet that fee is paid with test XLM, which are free.

## How to check that it is all real
<!-- keywords: verify, proof, stellar expert, explorer, transaction hash, receipts, open source, code -->

Everything Covenant does is recorded on the Stellar network and can be checked on StellarExpert, a public explorer for the network. On the overview page, the receipts section shows real transactions: each one has an identifier, called a hash, that opens the transaction on StellarExpert.

Moves the contract refuses have no hash, because they never reach the network: the network checks them first and stops them. The full code is open and can be read in the project's repository on GitHub.
