---
title: Using the demo
subtitle: A tour of the Covenant site, section by section
file: covenant-03-using-the-demo.pdf
lang: en
---

## How the public demo works
<!-- keywords: demo, public demo, example vault, read only, who can sign, what can I do, how does the demo work -->

The Covenant site opens an example vault that really exists on Stellar's test network. Everything you see is read live from the network: the balance, where the money is working, the rules and the router's permission.

Anyone can, without a wallet:

- See the balance and how the money is spread.
- Ask the network what would happen if the bot tried to put money into each venue.
- Review the rules and the state of the router.
- Open the receipts and the transactions on StellarExpert.

Actions that need a signature (depositing, withdrawing, changing rules, delegating or revoking) can only be done by the owner of that vault. If you connect your wallet and try one of them, the page will explain that the action must be authorised by another address. That is not a fault: it is exactly what the contract protects.

To take all of those actions yourself, use "Try it without a wallet" (next section).

## Trying it without a wallet
<!-- keywords: try without wallet, test wallet, sandbox, own vault, no wallet, try it, demo actions, simulation, probar sin wallet -->

The "Try it without a wallet" button lets you use Covenant end to end without installing anything. It is on the overview page, below the main buttons, and in the "Connect wallet" window.

When you use it, the page:

1. Creates a test key in your browser.
2. Gets 10,000 test XLM from Friendbot.
3. Deploys a vault of your own, with the same contract and the same example rules.
4. Creates a test router and delegates it for a week.
5. Opens your vault, already connected.

From there you can deposit, withdraw, change rules, delegate a router and revoke it. Every action is a real transaction on the test network, which you can open on StellarExpert. A bar at the top reminds you that you are using a test wallet and links to your vault.

The key lives only in that tab and has no real value: close the tab and it is gone. To go back to the example vault, use "Leave" in the top bar.

If Friendbot does not answer, the page says so and offers to try again or to use the simulation. In the simulation everything works the same way, but nothing is sent to the network.

## Moving the money as the bot
<!-- keywords: router, bot, put money to work, money not working, move as the bot, router vs vault, test router -->

The vault and the router are different things. You, as the owner, deposit and withdraw; only the router can put the money to work in a venue. Without a router, whatever you deposit stays free in the vault.

In the test vault you also control the test router:

1. Deposit XLM from Position.
2. Go to Venues, enter an amount in "Test with" and click "Ask".
3. Open a venue and use "Move here as the bot".

If the move keeps to your rules, the money moves and shows as "Working" in Position, with its transaction on StellarExpert. If it breaks a rule, for example a venue lent out past your ceiling, the contract refuses it and nothing is signed. If you revoke the router, its next attempts are refused too.

If your test vault has no router, the top bar offers "Add a test router".

## Getting around
<!-- keywords: navigation, menu, pages, sections, language, spanish, english, layout -->

The site has four sections, in the top menu:

- **Overview:** an introduction to Covenant, the rules explained, and the receipts.
- **Position:** the vault's balance and where the money is.
- **Venues:** the places where the money can work, and what the network would say about each one.
- **Covenant:** the vault's rules, the rule field and the router.

At the top right you can switch the language between English and Spanish and connect your wallet. On a phone, the sections are in the menu.

## Overview
<!-- keywords: home page, overview page, landing, hero, live verdict, receipts, carousel, how it works, faq -->

The overview page explains Covenant in a few steps:

- **Live verdict:** a card showing a real Blend pool, how much it has lent out and whether your exit ceiling would let the bot in. You can drag the ceiling to see the verdict change; it is only a preview and does not change the vault.
- **How it works:** three steps: you write the rules, you give the bot permission, and the contract refuses anything that breaks a rule.
- **The rules and the two promises:** in the withdrawal promise you can tap the bot's gates to close them and watch it being stopped while your withdrawal lane stays clear. In the revoke promise you can watch the bot's next attempt bounce.
- **Receipts:** real transactions on the network. Each receipt with a hash opens on StellarExpert. Refused moves have no hash because they never reach the network.
- **Cost and common questions.**

## Position
<!-- keywords: position page, balance, total, free, idle, working, where is the money, details, activity, owner, router address -->

The Position section shows the state of the vault:

- **Total:** all the money in the vault, in XLM.
- **Free:** money sitting in the vault, not invested. It is the first to be used when you withdraw.
- **Working:** money placed in a venue, earning a yield.
- **Where it is:** the venues holding money, and the share that is still free.
- **Details:** the contract address, the owner, the asset and the router, with the date until which it has permission.
- **Activity:** a history of what you have checked or signed from that page.

You will also see the two promises: "Withdrawal always works" and "Revoke is instant".

## Depositing and withdrawing
<!-- keywords: deposit, withdraw, add money, take money out, amount, all, quick buttons, how to deposit, how to withdraw -->

Both actions are in the Position section, and only the owner of the vault can sign them.

**To deposit:**

1. Click "Deposit".
2. Enter the amount in XLM, with up to 7 decimals.
3. Confirm and sign in your wallet.

The money arrives as free. The bot will only move it within your rules.

**To withdraw:**

1. Click "Withdraw".
2. Enter the amount or use the quick buttons: 25%, 50%, "Free only" or "All".
3. Confirm and sign in your wallet.

A withdrawal first uses what is free and, if more is needed, takes it out of the venues. No rule can block a withdrawal.

When it finishes, the window shows each stage: checked against your rules, signed in your wallet, and settled on the ledger, usually within about 5 seconds. The transaction link opens StellarExpert.

## Venues
<!-- keywords: venues page, pools, probe, test with, ask the network, filter, sort, refused, open, check, would it pass -->

The Venues section lists every place the vault could put money, with its yield, how much it has lent out and how much the vault holds in it. Labels show whether it is a real Blend pool ("Live pool") or a test venue ("Test").

**Testing a move:** enter an amount in "Test with" and click "Ask". The page asks the network, venue by venue, whether the bot could put that amount in. Nothing is signed or sent: it is only a question.

Each venue comes back as "Open" or "Refused". Open one to see the reasons rule by rule: whether it is on your list, whether it is lent out below your ceiling, how much room is left under the cap, whether there is a wait, and whether the router's permission is still valid.

You can filter by "All", "Open" or "Refused", search by name, and sort by yield, share lent out, money in the vault or name.

## Rules and the rule field
<!-- keywords: rules page, covenant page, rule field, drag the line, exit ceiling, toggle venue, allowed venues, unsigned changes, undo, review and sign -->

The Covenant section shows the vault's limits and lets you change them.

**Rule field.** A chart where each dot is a venue: further right means more lent out; higher up means more yield. The vertical line is your exit ceiling.

- Drag the line to move the ceiling. Venues left to its right, in the striped zone, are closed because you could not get out of them.
- Tap a dot to add that venue to your allowlist or remove it.
- The "Allowed venues" list updates at once and marks pending changes with "joins when you sign" or "leaves when you sign".
- "Undo" brings everything back to what is signed.
- Nothing changes until you click "Review and sign" and approve it in your wallet.

A venue that still holds money cannot be removed from the list. That money has to be moved out first.

## Editing limits and venues
<!-- keywords: edit limits, cap, exit ceiling, minimum gain, cooldown, ledgers, edit venues, review changes, loosen, tighten, change rules -->

Besides the rule field, you can change the values directly:

**Edit limits:**

- **Cap per venue (%):** the largest share of the total that can sit in a single venue.
- **Exit ceiling (%):** refuses venues that have lent out more than this percentage.
- **Minimum gain (bps):** how much a change of venue must gain to be allowed. 150 equals 1.5 percentage points.
- **Ledgers between moves:** the minimum wait between one move and the next. 12 ledgers are about one minute.

**Edit venues:** tick or untick the allowed venues.

Before you sign, the page shows a summary of the changes and says whether each rule becomes stricter, so the bot can do less, or looser, so the bot can do more. When a change loosens the rules, the button reads "Loosen and sign" so that the decision is a conscious one. Changes apply from the bot's next move.

## The router: delegating, changing and revoking
<!-- keywords: router, bot, delegate, change router, revoke, permission, expiry, how long, keeper -->

The router is the address allowed to move funds between your allowed venues. The Covenant section shows who it is and until when it has permission.

**To delegate or change the router:**

1. Click "Delegate a router" or "Change router".
2. Enter the router's address. It starts with G or C and is 56 characters long.
3. Choose the term: 1 hour, 1 day or 1 week.
4. Sign in your wallet.

**To revoke:**

1. Click "Revoke".
2. Confirm in the window.
3. Sign in your wallet.

The router loses access on its next attempt. Your money stays where it is, and you can delegate again whenever you like.

The router can never withdraw money, change a rule or reach a venue you did not approve.

## What the refusal messages mean
<!-- keywords: errors, refused, rejection messages, what does it mean, error codes, why was it rejected, venue too utilised -->

When an action breaks a rule, the page says so in plain words and nothing is signed. The most common messages:

- **"Not on your list."** The venue is not among the allowed ones.
- **"That venue is lent out past your exit ceiling."** It has lent out more than your rule allows.
- **"That would put more than your cap into one venue."** The cap per venue would be exceeded.
- **"The move does not earn enough to be worth making."** The difference in yield is below the minimum gain.
- **"A move was made too recently."** The gap between moves is still running.
- **"The router's term has ended"** or **"No router is set."** There is no valid permission.
- **"More than the vault holds free."** The amount is more than the money available.
- **"That venue still holds money."** It cannot leave the list until that money is moved out.
- **"Those limits don't fit together, or a venue is listed twice."** A value is out of range.
- **"Only the owner can do this"** or **"Only the router can move funds."** The action must be signed by another address.

## Receipts and StellarExpert
<!-- keywords: stellar expert, explorer, transaction, hash, receipt, verify on chain, contract page -->

StellarExpert is a public explorer for the Stellar network. There you can look up any contract, account or transaction.

- In the receipts section of the overview, each receipt with a hash opens its transaction.
- After you sign an action, the confirmation window includes the link to your transaction.
- In the footer, "The vault on Stellar Expert" opens the example vault's contract, with its history and balances.

If a link says "preview · not on the network", that action was simulated and there is no transaction to open.
