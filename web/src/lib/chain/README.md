# The chain layer

`src/lib/chain.ts` implements the `Chain` interface in `src/lib/types.ts` against the
Covenant contracts on Stellar testnet. `types.ts` was not touched.

```
chain.ts          createChain(): the interface, and the send/confirm path
chain/net.ts      RPC plumbing, ScVal encoding and decoding
chain/errors.ts   Error(Contract, #N) -> { errorCode, errorName }
chain/venues.ts   VENUE_DIRECTORY: label and `real`, which are not on-chain
chain/wallet.ts   the wallet kit, loaded only when someone connects
```

Everything below under **Verified live** was run against
`https://soroban-testnet.stellar.org` on 2026-12-26, around ledger 6,464,100, by
bundling `chain.ts` with esbuild and calling it from Node. The values are what came
back. `npx tsc --noEmit` passes.

---

## Verified live

### Reads — `readVault`, `readLedger`

Both deployed vaults, every field, in one call each.

> Verified against the earlier testnet deployment (before 2026-12-27); the addresses
> below are that deployment's. The current ones are in `TESTNET`, in `chain.ts`.

**`CDYRQE…K5747UM` (mock venues)**, at ledger 6,464,146:

| | |
|---|---|
| owner | `GAYQ23O5EZOJZONPTIHKOZLR7HXMQ2FT3SRK3VUKKWETELDJNLKOJD57` |
| token | `CDLZFC…U2HHGCYSC` (XLM SAC, `decimals()` = 7, checked) |
| rules | maxVenueBps 4000, minGainBps 150, maxUtilBps 9000, minInterval 12, 3 venues |
| delegation | router `GCJGITX3…SKMDM7MO`, expiresAt 999999999 |
| idle | 800000000 stroops |
| lastMove | 6463987 |

| venue | label | apyBps | utilBps | balance |
|---|---|---|---|---|
| `CCU4B7…QRQD64IC` | Test venue — steady | 500 | 5000 | 1000000000 |
| `CAFNX4…VWEWG7EYU` | Test venue — higher paying | 900 | 5000 | 1200000000 |
| `CB74B7…L26WEXWFW` | Test venue — illiquid | 4000 | 9500 | 0 |

**`CB7GZE…HBBTZBJ3` (real Blend)**, at ledger 6,464,147: maxUtilBps 9500, one venue,
idle 3000000000, lastMove 6463750, and from the adapter `CDA75E…OUOV2FB2`:
**apyBps 18219, utilBps 9242, balance 1732**. The utilisation matches what
`AGENTS.md` records for the live XLM reserve (~9242), so the adapter's derived
numbers are reaching this layer intact through a nested cross-contract read.

Reads need **no funded account and no friendbot**. `keeper/src/blend.ts` funds a
throwaway keypair; that turns out not to be necessary. This layer simulates from
the all-zero address `GAAAAA…AAAWHF`, which has never existed on testnet, and the
RPC simulates happily. A constant was chosen over a random key so a failing read is
reproducible.

### Refusals — `simulateInvest`, `simulateRebalance`

Every one of these was produced by the deployed vault and came back with
`errorCode` and `errorName` set. No wallet was connected for any of them.

| call | result |
|---|---|
| invest into `CDXCH4…` (not on the allowlist) | `#5 VenueNotAllowed` |
| invest 50 XLM into the steady venue (would pass 40% of total) | `#6 ConcentrationExceeded` |
| rebalance steady → higher-paying, 1 XLM | `#6 ConcentrationExceeded` |
| rebalance higher-paying → steady (a move down in yield) | `#7 GainTooSmall` |
| invest into the 95%-utilised venue | `#8 VenueTooUtilised` |
| rebalance into the 95%-utilised venue | `#8 VenueTooUtilised` |
| invest 0, and invest −5 | `#10 AmountNotPositive` |
| invest 30000 XLM (more than idle) | `#11 InsufficientIdle` |
| rebalance out of a venue holding nothing | `#12 InsufficientPosition` |
| rebalance a venue to itself | `#13 SameVenue` |
| `setRules` with `maxVenueBps: 0` | `#14 BadRules` |
| invest 1 XLM into the steady venue | permitted |
| invest 1 and 100 XLM into the **real Blend** adapter | permitted |
| invest 200 XLM into the real Blend adapter | `#6 ConcentrationExceeded` |

`#9 CooldownActive` was seen live too, on `invest` and on `rebalance`, while the
keeper was moving funds and `lastMove` was within `minInterval` of the current
ledger. It is listed separately because by the time the final regression ran the
vault had been idle for 150 ledgers and nothing could reproduce it on demand; the
error string it produced, `HostError: Error(Contract, #9)`, parses through the same
two paths as every row above.

### Writes — up to the signature

`deposit`, `withdraw`, `setRules`, `delegate` and `revoke` were all driven against
the live vault from a friendbot-funded account standing in for a connected wallet.
Each one simulated, and each correctly reported that the call must be authorised by
`GAYQ…JD57` rather than by the connected account — the owner check happens before
the wallet is ever opened. `setRules` with a zero cap returned `#14` first, which is
the right precedence: a contract refusal outranks a signer mismatch.

An unfunded connected account reports *"Could not load GDX4…4O4F from the network.
It may be unfunded."*

The `Rules` struct encoder was checked the hard way: `rulesToScVal` was fed the
values read back from `rules()` and its XDR compared byte-for-byte with the XDR the
contract returned. They are identical. A Soroban struct is a sorted map, and a
wrong key order or integer width would have produced a struct the contract decodes
into *different numbers that it would then enforce*, so this is checked rather than
assumed.

### Other live checks

- An undeployed but well-formed contract address → *"The contract has no state at
  this address. Either it was never deployed here, or testnet has been reset."*
  (`Error(Storage, MissingValue)`).
- A `G…` address or junk where a vault was expected → *"… is not a Stellar contract
  address."*, caught before any network call.
- An unknown function on a live contract → `Error(WasmVm, MissingValue)`.
- `connect()` with no browser rejects with `WalletUnavailable` and a sentence, not
  a stack trace.

---

## Not verified live

- **Signing and submission.** No key for the vault owner exists in this repo, and
  none was looked for. Everything up to `wallet.sign()` is exercised; the signature,
  `sendTransaction`, `pollTransaction` and the on-ledger failure path are written
  but unrun. The confirm path is ordinary SDK use, but treat it as unproven.
- **The wallet kit itself.** `StellarWalletsKit`, `allowAllModules()` and the picker
  modal need a browser. The module imports and types check; nothing beyond that has
  been run.
- **`#1 NotOwner` and `#2 NotRouter`.** Declared in the contract's error enum but
  unreachable: the contract guards those paths with `require_auth`, which fails as a
  host auth error rather than returning the enum. They are in `CONTRACT_ERRORS` and
  would parse if they ever appeared.
- **`#3 NoDelegation` and `#4 DelegationExpired`.** Both deployed vaults have a live
  delegation with `expiresAt` 999999999, so neither could be provoked without
  deploying a vault.
- **Expired ledger state.** `simulateCall` reports a restore preamble as *"this
  vault's state has expired…"* rather than restoring it. The branch is written and
  typed but has never fired.

---

## How a refusal is turned back into a rule

The contract returns `Err(Error::VenueTooUtilised)`. That reaches us as the host
error `Error(Contract, #8)`, and #8 is the whole point — it is the difference
between "which rule stopped this" and "transaction failed".

Two independent paths recover it, and both were checked against the live vault on
the same calls, agreeing every time:

1. **The error string.** `sim.error` is `"HostError: Error(Contract, #8)"`, matched
   with `/Error\(\s*Contract\s*,\s*#(\d+)\s*\)/`. This is what testnet RPC returns
   today, and it is tried first.
2. **The diagnostic events.** `sim.events` is an array of `xdr.DiagnosticEvent`. The
   last one carries an `ScVal` of type `scvError` whose `contractCode()` is 8.
   `errorInScVal` descends through vectors and maps rather than assuming a position,
   because the error turns up sometimes as a topic and sometimes as the data.

Path 2 is not redundant. A transaction that fails *after* submission has no error
string at all — only `diagnosticEventsXdr` — so it is the only path that works
there.

The number is then looked up in `CONTRACT_ERRORS` from `types.ts`, which is the
single source of names. A code the map does not know still comes back with its
number and says plainly that the deployed build may be newer than the page.

Anything that is not a contract refusal gets a sentence instead of a code:
`Error(Storage, MissingValue)` becomes a note about testnet resets, `Error(Auth, …)`
a note about authorisation, and anything else is passed through as it arrived.

---

## Fragile, in rough order

- **`VENUE_DIRECTORY` is hard-coded addresses.** `label` and `real` are not on-chain
  and cannot be. If testnet resets and `deploy-testnet.sh` runs again, every key in
  that map is wrong and every venue renders as "Unknown venue CDA7…2FB2" with
  `real: false`. The Blend adapter losing its `real` flag is the damaging case,
  because the interface uses it to say which yield is a real one. `deploy.env` is the
  file to copy from after a redeploy.
- **Simulation from an account that does not exist.** It works today. It is not a
  documented guarantee, and an RPC that starts requiring a funded source would break
  every read at once. `createChain({ simSource })` is the escape hatch; friendbot and
  a throwaway keypair, as `keeper/src/blend.ts` does, is the fallback.
- **`readVault` fans out.** One call for `rules`, then five in parallel, then one plus
  three per venue. For a three-venue vault that is fifteen RPC calls, and nothing
  here rate-limits or caches. A vault with a long allowlist, or a UI that polls
  briskly, will find the limits of a public RPC endpoint.
- **Parsing an error out of a string.** Path 1 depends on RPC wording that is not a
  contract. Path 2 covers it, but if both the wording changed *and* the event layout
  changed, refusals would degrade to prose — the exact failure this layer exists to
  prevent. Worth a check after any RPC or SDK upgrade.
- **The Blend adapter's `balance(owner)` ignores its argument** and reports the
  adapter's own pool position. For the Blend vault, a venue balance is therefore
  "what the adapter holds in the pool", which is the same thing only because this
  one adapter serves one vault. `readVault` reports what the venue says, which is the
  same number the vault's own concentration rule uses, so the figure on screen is the
  figure being enforced.
- **A remembered wallet address in `localStorage`.** `connected()` returns it after a
  reload without having asked the wallet to confirm it. A stale value fails at
  signing with the wallet's own message rather than earlier and more clearly.
- **`minInterval`, `expiresAt` and `lastMove` are `u64` on-chain and `number` here**,
  because `types.ts` says `number`. Fine to about 2^53; `expiresAt` 999999999 is
  nowhere near it.
