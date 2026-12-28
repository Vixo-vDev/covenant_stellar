---
title: Common questions
subtitle: Short answers to the questions people ask most
file: covenant-04-common-questions.pdf
lang: en
---

## Can the bot steal my money?
<!-- keywords: can the bot steal, theft, safe, trust the bot, router steal, take my money, security -->

No. The bot can only move funds between the venues you approved and within your rules. It cannot withdraw money, cannot send it to another address and cannot change the rules. The contract refuses any attempt outside those limits, and refused attempts do not even reach the network.

## What happens if Covenant disappears?
<!-- keywords: what if covenant disappears, shut down, company gone, dependency, offline website -->

Your money does not depend on the website or on the people who built it. The vault is a contract on the Stellar network, and withdrawing is a direct call to that contract. Even if the website stopped existing, the owner could withdraw their funds with any tool that works with Stellar.

## Why does it refuse a pool paying more than 1,000%?
<!-- keywords: high apy, why refuse high yield, 1400%, high rate rejected, too good to be true -->

Because a very high yield usually means almost all of that pool's money is already lent out. If a pool has lent out 99%, you could get in but not get out when you need to. That is what the exit ceiling is for: the bot does not go where you would be stuck, however attractive the yield looks.

## Can I withdraw at any time?
<!-- keywords: withdraw any time, can I withdraw, locked, lockup, withdrawal blocked -->

Yes. No rule, no router and no expiry can block the owner's withdrawal. A withdrawal uses the free money first and then takes it out of the venues. The only practical condition is that the venue has money available to pay out. That is why the exit ceiling keeps the bot out of venues that have lent out too much.

## What happens when I revoke the router?
<!-- keywords: revoke, what happens when I revoke, stop the bot, cancel permission -->

The router loses its permission immediately: its next attempt is already refused. Your money stays where it is, whether free or in a venue. You can withdraw it whenever you like or delegate to another router later.

## Do I need a wallet to use the site?
<!-- keywords: do I need a wallet, without wallet, browse without wallet, view only -->

Not to look around. You can see the vault, check the venues and review the receipts without connecting anything. To take actions without installing anything, use "Try it without a wallet", which makes you a test wallet and a vault of your own. If you would rather use a wallet of your own, the guide "Creating and preparing your wallet" explains the process step by step.

## Why can't I sign in the example vault?
<!-- keywords: cannot sign, example vault, not authorised, must be authorised by, other address, demo vault owner -->

Because the example vault belongs to the project's account, and the contract only lets its owner deposit, withdraw or change rules. If another wallet tries, the page explains that the action must be authorised by another address. That is the contract's protection at work: nobody but the owner can move or change their vault.

To try those actions, use "Try it without a wallet": the page makes you a test wallet and a vault of your own on the test network, with nothing to install.

## Is the money real?
<!-- keywords: real money, testnet, test money, value, mainnet, worth -->

No. Covenant currently runs on Stellar's test network, where XLM have no monetary value and are free to get. It is an environment for trying things out without risk.

## Has Covenant been audited?
<!-- keywords: audit, audited, security review, is it safe, risks -->

No. The code has not been audited by a third party. It is covered by automated tests, including simulated attacks that the contract must refuse, but that is no substitute for an audit. That is why it is only used with test funds.

## How much does Covenant charge?
<!-- keywords: fees, cost, commission, how much does it cost, charges -->

Nothing. Covenant charges no fee for use, on yield or on withdrawal. The only charge is the Stellar network fee for each transaction, usually less than one US cent, and on Testnet it is paid with test XLM.

## What is Blend?
<!-- keywords: blend, blend protocol, lending pool, what is blend, real pool -->

Blend is a lending protocol on the Stellar network. People deposit into its pools and earn interest from those who borrow. Covenant connects to Blend's real XLM pool on the test network, and the site shows its yield and how much it has lent out, read live.

## Why is only Blend's XLM pool shown?
<!-- keywords: why only xlm pool, usdc, weth, wbtc, other assets, other pools, blend reserves, different asset -->

Because the vault holds XLM. Blend also has USDC, wETH and wBTC pools, but they lend other assets: they could not take the vault's XLM. That is why they are not on its allowlist. Covenant does read their rates for its market studies, but the bot would never try to use them.

## What are the test venues?
<!-- keywords: test venues, mock venue, fake pool, test pool, why test venues -->

Besides Blend's real XLM pool, the example vault includes test venues created by the project. They show the rules at work in every case, because their yield and how much they have lent out can be adjusted. They earn no real yield. On the site they are labelled "Test".

## Is this financial advice?
<!-- keywords: financial advice, investment advice, should I invest, recommendation -->

No. Covenant is experimental software on a test network. Nothing on the site, in these guides or from the assistant is financial or investment advice.

## How can I check that it all works?
<!-- keywords: verify, prove, check it works, evidence, stellar expert, transactions, code -->

Every signed move is recorded on the Stellar network and can be checked on StellarExpert from the receipts on the overview page. Refusals can be checked in the Venues section, which asks the network live. The full code is open and can be read on GitHub.

## What should I do if something does not load?
<!-- keywords: not loading, error reading vault, page broken, testnet down, retry -->

If the page shows "Couldn't read the vault just now.", use "Try again". Stellar's test network can have short interruptions. If the problem persists, the test network may have been reset, which happens a few times a year and erases the contracts deployed on it.
