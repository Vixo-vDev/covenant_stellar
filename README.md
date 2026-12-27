# Covenant

A router tried to move 40,001 of your 100,000 into a single pool.
Your cap was 40%.

```
Error(Contract, #6)  ConcentrationExceeded
```

That refusal is the product.

Covenant is a Soroban vault that holds your funds and lets something else — a bot, an
agent, a curator — move them between yield venues on your behalf. It writes your limits
into the contract and re-checks every one of them on every move. Not a policy. Not a
promise. A revert.

Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit),
Dec 14–29 2026. Stellar testnet, unaudited, no real money.

---

## What it refuses

Six rules, set by the depositor and only by the depositor.

| It refuses | Because you said |
|---|---|
| A venue that isn't yours | only these venues, ever |
| Too much in one place | never more than this share in one venue |
| A venue you couldn't leave | never above this utilisation |
| A pointless move | not for less than this much extra yield |
| A restless router | not more often than this |
| A stale permission | and not after this ledger |

Every refusal is a typed error the interface can explain, not a silent failure.

## What it never refuses

Two things no rule, router, pause or expiry can stand in the way of:

**Your withdrawal.** It takes idle funds first, then unwinds venues until your amount is
covered. There is no path in this contract that blocks it.

**Your revocation.** One call and the router is gone, effective on the next instruction it
tries.

## Why the router can't argue

A router that could report its own numbers could justify anything. So it reports nothing.

`rebalance(from, to, amount)` carries no yield figures and no utilisation figures. The
contract asks the venues directly, through `apy_bps()` and `util_bps()`, and decides from
their answers. A compromised router can still propose a move. It cannot invent a reason
for one.

## Why the utilisation rule is in here at all

Because a pool can pay well and still be a trap.

Blend's `TestnetV2` USDC reserve, read over Soroban RPC on **Stellar testnet at ledger
6,463,232**: 308,130 USDC supplied against 292,027 borrowed, which is **94.77% utilisation
against the pool's own 95% ceiling**. It pays 30.29% to suppliers. A depositor there is
earning on money they cannot take out, and nothing tells them before they go in.

Covenant reads that number itself, before it enters, and stops at the line you drew. Here
is the keeper doing exactly that against the live pool — read-only, no keys, no signing:

```
$ npm run survey

Blend TestnetV2 · USDC
ledger 6463225

  supplied        308,130.87 USDC
  borrowed        292,027.52 USDC
  utilisation     94.77%
  pool's ceiling  95.00%
  supply APY      30.29%

A vault holding 100 USDC, with the default covenant
(cap 40.00%, exit ceiling 90.00%):

  would stay put — no venue is both allowed and exitable right now
```

30.29% on the table, and the answer is no. That is the whole argument in one screen.

## The proof

Fourteen attacks, each a test, each named for what it tries, each required to fail:

```
attack_router_exceeds_concentration_cap         one stroop over a 40% cap
attack_router_uses_unapproved_venue             a venue advertising 50% yield, off the list
attack_router_enters_a_venue_it_could_not_exit  95% utilisation against a 90% ceiling
attack_router_churns_for_a_trivial_gain         1 point of gain against a 1.5 minimum
attack_router_moves_twice_inside_the_cooldown   two moves, same ledger
attack_router_tries_to_withdraw_to_itself       the one thing only the owner may do
attack_router_changes_the_rules                 loosening the cap it just hit
attack_router_acts_after_expiry                 one ledger past its permission
attack_router_acts_after_revocation             the owner already said no
attack_stranger_invests                         an address that was never delegated
attack_router_invests_more_than_the_vault_holds
attack_router_divests_more_than_the_position
attack_rebalance_into_the_same_venue
attack_zero_and_negative_amounts
```

And two tests for the promises: the owner withdraws in full while a live router holds a
permission and the funds sit in a venue, and revocation takes effect at once.

```bash
cargo test            # both contracts
cd keeper && npm test # the router bot
```

43 tests: 20 on the vault, 8 on the rate arithmetic, 15 on the keeper.

## Two implementations, one set of numbers

The keeper decides what to propose; the contract decides what to allow. If their
arithmetic drifts, the keeper starts proposing moves the chain then reverts, and the owner
pays the fees for it.

So both are pinned to the same vector, read from the live reserve at ledger 6,463,232:
`contracts/blend_venue/src/rate.rs` and `keeper/src/rate.test.ts` assert the same 9477 bps
of utilisation and the same 3029 bps of yield. Edit one without the other and the suite
fails.

The keeper also refuses, on its own side, to propose anything the contract would reject —
not as a security measure, since the contract is what actually stops it, but so a doomed
move never costs a fee.

## Where it actually stands

Honest, because the hackathon scores what it can confirm and nothing else.

**Done.** The vault contract with its six rules and two guarantees, the Blend adapter, the
keeper's policy engine and its live read of the pool, and 43 passing tests across Rust and
TypeScript.

**Not done.** The deployable `.wasm` — the `wasm32v1-none` Rust target could not be
installed in the build environment, so no binary has been produced. Nothing has been
deployed, and you will find no contract ID or transaction hash anywhere in this README,
because there isn't one yet. The adapter has therefore never run against the real pool:
its reads of Blend's interface are modelled from Blend's documentation and from the live
contract's own responses, and its arithmetic is tested against figures taken from the
chain, but the write path is unproven until it is deployed.

**Next.** Deployment to testnet, then the keeper's signing half, then a page where the
rules are controls instead of code.

## Licence

MIT.
