---
title: Creating and preparing your wallet
subtitle: Step by step to connect to Covenant on the test network
file: covenant-02-create-your-wallet.pdf
lang: en
---

## What a wallet is and why you need one
<!-- keywords: wallet, what is a wallet, why do I need, sign, signature, keys, account -->

A wallet is an app that keeps the keys to your Stellar account and lets you sign transactions. Signing is how you give your authorisation: nothing leaves your account without your signature.

In Covenant, a wallet is only needed to act: to deposit, withdraw, change rules, delegate a router or revoke it. To look at the vault, check the venues or review the receipts, you do not need a wallet at all. And to try the actions without installing anything, there is the "Try it without a wallet" button, described in the guide "Using the demo".

Covenant will never ask for your secret key or your recovery phrase. Every action opens your wallet so that you can read and approve what you are about to sign. If any site asks for your recovery phrase, close it.

## Which wallet to use
<!-- keywords: which wallet, recommended wallet, varial, freighter, xbull, lobstr, rabet, hana, albedo, supported wallets -->

We recommend **Varial**, the official wallet of the Stellar Development Foundation. Varial is the new name of **Freighter**: it is the same extension under a new name. In Covenant's wallet picker it may still appear as "Freighter".

Covenant also works with other Stellar wallets, such as xBull, LOBSTR, Rabet, Hana, Klever, Albedo and HOT Wallet. This guide walks through the steps with Varial because it is the simplest way to start.

Varial installs as a browser extension. It works in Chrome, Brave, Edge and other Chromium-based browsers, as well as in Firefox.

## Step 1: install Varial
<!-- keywords: install, download, extension, chrome web store, add to browser, step 1 -->

1. Open your browser's extension store (in Chrome, the Chrome Web Store) and search for "Varial".
2. Check that it is published by the Stellar Development Foundation before installing. Be wary of copies with similar names.
3. Click "Add" or "Install" and confirm.
4. Pin the extension to the browser toolbar, using the puzzle-piece icon, so it is always at hand.

Important: if Covenant was open while you installed the extension, reload the page. An extension can only talk to pages opened after it was installed.

## Step 2: create your account and save the recovery phrase
<!-- keywords: create account, new wallet, recovery phrase, seed phrase, mnemonic, password, backup, step 2 -->

1. Open Varial and choose to create a new wallet.
2. Set a password. This password only unlocks the extension on your computer.
3. Varial will show you a 12-word recovery phrase. Write it down on paper, in order, and keep it somewhere safe.
4. Confirm the phrase when Varial asks you to.

The recovery phrase is the master key to your account. Whoever has it controls your funds. Do not share it with anyone, do not keep it in screenshots and never type it into a website. Covenant will never ask for it.

If you already have a Stellar account, you can import it with its recovery phrase instead of creating a new one.

## Step 3: switch to the test network (Testnet)
<!-- keywords: testnet, switch network, change network, test net, mainnet, network settings, step 3 -->

Covenant currently runs on Stellar's test network, called Testnet. Your wallet must be on that same network.

1. Open Varial.
2. Click your account name, at the top left.
3. Open the settings with the gear icon.
4. Go to "Network".
5. Under "Current Network", choose "Test Net".

If Varial shows a message such as "Activate your wallet, add at least 2 XLM", you are still on the main network, where real money is used. Switch to Test Net before going on.

## Step 4: get test XLM
<!-- keywords: test xlm, friendbot, fund account, faucet, free xlm, activate account, step 4 -->

On Testnet, accounts are activated with test XLM, which have no value and come free from a service called Friendbot.

Option A, from Varial: when you switch to Test Net, if your account does not exist on that network yet, Varial offers to activate it with Friendbot. Accept, and within seconds you will have 10,000 test XLM.

Option B, from the browser:

1. Copy your address from Varial. It is a long string that starts with the letter G.
2. Open this address, replacing the end with yours: `https://friendbot.stellar.org/?addr=YOUR_ADDRESS`
3. When the page finishes loading, go back to Varial: you should see 10,000 XLM.

Friendbot limits how often it can be used. If it fails, wait a few minutes and try again.

## Step 5: connect your wallet to Covenant
<!-- keywords: connect wallet, connect, sign in, link wallet, choose wallet, step 5 -->

1. Open Covenant and click "Connect wallet", at the top of the page.
2. Read the security window and click "Choose a wallet".
3. In the picker, choose "Freighter" (that is Varial) or the wallet you installed.
4. Your wallet will open and ask permission to share your address with Covenant. Accept.

Once connected, you will see your shortened address at the top of the page. To disconnect, use the "Disconnect" button. Connecting moves no funds and signs nothing; it only tells the page which account is yours.

## Common problems when connecting
<!-- keywords: troubleshooting, not available, wallet not detected, no wallet, error, did not answer, problems connecting -->

**"There is no Stellar wallet ready in this browser."** The page found no wallet extension. Install Varial, reload the page and try again.

**The wallet shows as "Not available" in the picker.** The extension is not installed, or the page was opened before it was installed. Reload the page.

**"The wallet did not answer."** The wallet is locked or the approval window was closed. Unlock the extension with your password and try again.

**Signing fails even though I am connected.** Check that your wallet is on Test Net and that your account has test XLM.

**A notice that the call must be authorised by another address** ("This call must be authorised by…"). Only the owner of that vault can sign that action. See the guide "Using the demo" to find out what you can do in the example vault.

## Good security habits
<!-- keywords: security, safety, phishing, scam, protect, keys, best practices -->

- Never share your recovery phrase or your secret key. No legitimate service will ask for them.
- Before signing, read what your wallet shows you: which contract, which action and which amount.
- Use a separate account just for testing when you work on Testnet.
- Install wallets only from your browser's official store, and check who publishes them.
- If something looks odd, cancel the signature. Declining to sign never costs you anything.
