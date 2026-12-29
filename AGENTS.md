# How to run Covenant

Written for whoever has to verify this in ten minutes, human or otherwise.
Nothing here needs a key of ours, a secret, or anything beyond a clone.

## The fastest thing that proves something

Open https://covenant-stellar-gamma.vercel.app/?try=1. No install, no wallet: it builds a
vault of your own on testnet and lets you deposit, change the rules, and move funds as the
bot, each a real transaction linked to StellarExpert.

From a clone:

```bash
cargo test
```

48 tests across three contracts, seventeen of them attacks that must fail. No network, no
toolchain beyond Rust. The keeper adds 24 (`cd keeper && npm test`) and the web 48
(`cd web && npx vitest run src/test`).

```bash
cd keeper && npm install && npm test && npm run survey
```

`npm test` is the keeper's 24. `npm run survey` reads Blend's live pool over public RPC and tells
you what Covenant would make of each of its four reserves — read-only, no keys, no signing.
Reserves lent out past the 90% exit ceiling come back "stays out"; when this was written
that was XLM, wETH and wBTC, while USDC, at about 84%, came back "would go in".

## Verify the deployed contracts without deploying anything

Everything below is live on Stellar testnet.

```
Vault the web opens  CCELBRGDOFWULXSGGURG6VIUVE3OTVHUJYUVMPVWOCFNUAFBUMFF4ZJE  (Blend XLM + two test venues)
Vault, mock venues   CAKET6D4PQWXUMTIIBDI67VI4PFJAUM55OCQBBGO4TPLEX4RNM6BMOHG
Vault, real Blend    CAXQGTRHO3MF6ZKZAQFKNRANNY3ZDIE6A3GSNWCBVSXEB6CXY3EL5WYN
Blend adapter        CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6
Blend TestnetV2 pool CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
```

On StellarExpert, open them on the testnet network: a search on its default network
(mainnet) finds nothing. For example
https://stellar.expert/explorer/testnet/contract/CCELBRGDOFWULXSGGURG6VIUVE3OTVHUJYUVMPVWOCFNUAFBUMFF4ZJE.

Ask the adapter what the real pool is doing right now:

```bash
stellar contract invoke --id CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6 \
  --source-account <any funded testnet account> --network testnet --send=no -- util_bps
```

It answers with Blend's XLM utilisation in basis points, read from the pool, on-chain.
Around 9249 when this was written. `apy_bps` answers the same way.

## Run the whole thing against your own deployment

Needs Rust with the `wasm32v1-none` target, and stellar-cli v30+.

```bash
rustup target add wasm32v1-none
stellar contract build

./scripts/deploy-testnet.sh     # funds the keys, deploys three vaults, delegates (~2 min)
source deploy.env

./scripts/attack.sh             # thirteen attacks, all refused (run it before demo.sh)
./scripts/demo.sh               # the legitimate flow, a hash per step (~1 min); revokes the router
./scripts/demo-blend.sh         # the same against live Blend: refused, then allowed
```

`attack.sh` exits non-zero if anything it fires is *not* refused, so it works as a check
and not only as a demonstration.

## Run the interface

```bash
cd web && npm install
npm run dev                 # the live testnet vault; connect a wallet to sign
VITE_MOCK=1 npm run dev     # a simulated vault in the browser, no wallet needed
```

To act on the page without a wallet, open it with `?try=1` (or press "Try it without a
wallet"): it mints a throwaway testnet key in the browser, funds it from Friendbot, deploys
a vault of your own with a test router delegated to it, and opens it connected. Deposits,
rule changes, delegation, revocation and withdrawals there are real testnet transactions;
each confirmation links to StellarExpert. In Venues, "Move here as the bot" signs the test
router's invest: a move within the rules lands, one that breaks them is refused. If
Friendbot is down it offers the simulated vault instead, and says so.

The assistant (bottom right) answers from the user guides in `web/public/docs`, in English
or Spanish depending on how the question is written.
Deployed on Vercel, `api/chat.ts` writes the answers with Gemini when `GEMINI_API_KEY` is
set; locally, or without a key, it quotes the matching passage of the guide instead.

## Run the keeper

```bash
cd keeper
KEEPER_SECRET=$(stellar keys show router) VAULT=$VAULT npm run keep -- --dry-run
```

Drop `--dry-run` and it signs and submits. Add `--watch` and it keeps going. The key it
takes is the router's: it cannot withdraw, cannot change the rules, and cannot reach a
venue the owner did not approve.

## What you will not find, and why

**No transaction hashes for the attacks.** Soroban simulates before it submits, so a call
the contract rejects never reaches the ledger. There is nothing to link to. `attack.sh` is
the evidence instead, and you can run it against a vault you deployed yourself.

**No audit.** None of this has been audited. Testnet only, test money only.

**The mock venues pay nothing.** `mock_venue` is a test instrument with a dial on it, so
the rules can be driven to their edges on a real network. Only the Blend adapter touches a
real yield source, and only XLM has actually been supplied through it.

## If testnet has reset

It does, a few times a year, and it takes every contract with it. The addresses above will
answer with nothing. Run `./scripts/deploy-testnet.sh` and you will have your own in about
two minutes.

## Layout

```
contracts/covenant      the vault: rules, delegation, enforcement
contracts/blend_venue   Blend v2 as a Covenant venue, and the rate arithmetic
contracts/mock_venue    a venue with a dial on it, for testing the edges
keeper                  the router bot: reads, decides, signs
scripts                 deploy, attack, demo
web                     the interface
```
