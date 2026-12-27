# The Covenant interface

```bash
npm install
npm run dev
```

Opens on the showcase vault, reads the chain, and needs no wallet to do it. Connect one
only to deposit, withdraw, change a rule or revoke the router.

## How it is put together

`src/lib/types.ts` declares a `Chain` interface and the whole interface is written against
it and nothing else. Two implementations satisfy it:

- `src/lib/chain.ts` — the real one. Soroban RPC for reads and simulations, the Stellar
  Wallets Kit for signing. `src/lib/chain/README.md` records what was verified live.
- `src/lib/mock.ts` — believable data, no network. Change one line in `src/main.tsx` to run
  the whole interface on it.

Reads and simulations go out from an address that has never existed, so nothing about
looking at a vault requires an account.

## The part worth looking at

The Venues page asks the chain what would happen to a move of a given size into every
venue, before anyone signs, and shows the verdict. A refused venue carries the rule that
refused it, the numbers behind it, and the contract's own error — `Error(Contract, #8)
VenueTooUtilised` and the rest. Soroban rejects those at simulation, so they never reach
the ledger and cost nothing.

Four of the venues are adapters over live Blend reserves. Their yields are real, and so is
the reason you cannot have them.

## After a testnet reset

`src/lib/chain/venues.ts` maps contract addresses to names, and `TESTNET` in
`src/lib/chain.ts` holds the deployed addresses. Both are hard-coded. Redeploy with
`scripts/deploy-testnet.sh` and copy the new addresses from `deploy.env` into those two
files, or every venue will render as unknown.
