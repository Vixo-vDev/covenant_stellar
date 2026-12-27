# How to run Covenant

Written for whoever has to verify this in ten minutes, human or otherwise.
Nothing here needs a key of ours, a secret, or anything beyond a clone.

## The fastest thing that proves something

```bash
cargo test
```

43 tests across two contracts, fourteen of them attacks that must fail. No network, no
toolchain beyond Rust.

```bash
cd keeper && npm install && npm test && npm run survey
```

`npm test` is 15 more. `npm run survey` reads Blend's live pool over public RPC and tells
you what Covenant would make of it — read-only, no keys, no signing. It should report
about 92% utilisation on XLM and decline to enter.

## Verify the deployed contracts without deploying anything

Everything below is live on Stellar testnet.

```
Vault, mock venues   CDYRQE2LORK3KJMXDHD6WDTMUMRLDVPJ2QV6P36WRMII4LNIGK5747UM
Vault, real Blend    CB7GZE2XTA6BG6RQHRTX4O7V43RI32G2ECWCHIINRZFCU6Y4HBBTZBJ3
Blend adapter        CDA75EEWKZP7DDXP7A7BYO7OYXRQTMCXGT2BUWZPEOTFE7NNOUOV2FB2
Blend TestnetV2 pool CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF
```

Ask the adapter what the real pool is doing right now:

```bash
stellar contract invoke --id CDA75EEWKZP7DDXP7A7BYO7OYXRQTMCXGT2BUWZPEOTFE7NNOUOV2FB2 \
  --source-account <any funded testnet account> --network testnet --send=no -- util_bps
```

It answers with Blend's XLM utilisation in basis points, read from the pool, on-chain.
Around 9242 when this was written. `apy_bps` answers the same way.

## Run the whole thing against your own deployment

Needs Rust with the `wasm32v1-none` target, and stellar-cli v30+.

```bash
rustup target add wasm32v1-none
stellar contract build

./scripts/deploy-testnet.sh     # fresh keys, funded; deploys and delegates
source deploy.env

./scripts/attack.sh             # ten attacks, all refused
./scripts/demo.sh               # the legitimate flow, a hash per step (~1 min)
```

`attack.sh` exits non-zero if anything it fires is *not* refused, so it works as a check
and not only as a demonstration.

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
answer with nothing. Run `./scripts/deploy-testnet.sh` and you will have your own in a
minute.

## Layout

```
contracts/covenant      the vault: rules, delegation, enforcement
contracts/blend_venue   Blend v2 as a Covenant venue, and the rate arithmetic
contracts/mock_venue    a venue with a dial on it, for testing the edges
keeper                  the router bot: reads, decides, signs
scripts                 deploy, attack, demo
web                     the interface
```
