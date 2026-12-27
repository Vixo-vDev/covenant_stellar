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

## Live on testnet

| | |
|---|---|
| Vault | [`CDYRQE2LORK3KJMXDHD6WDTMUMRLDVPJ2QV6P36WRMII4LNIGK5747UM`](https://stellar.expert/explorer/testnet/contract/CDYRQE2LORK3KJMXDHD6WDTMUMRLDVPJ2QV6P36WRMII4LNIGK5747UM) |
| Venue, 500 bps | `CCU4B7ZLIB3HVECR465SSY6Z7Q5GJ5KLUOZRQWWXYZD43VB6QRQD64IC` |
| Venue, 900 bps | `CAFNX4VBZ6QIAJ7US3NVFP475TEEOEZ7AJG2DAFF7FMRKBNVWEWG7EYU` |
| Venue, 4000 bps at 95% utilisation | `CB74B74NQZASG3B6BNBRJ6UXKCTBSW5ZVORRTABLOQGAZKBL26WEXWFW` |
| Venue, 5000 bps, off the allowlist | `CDXCH47RH27MJMV5GO3W7K7Z5QJQ7DJCJ56WJXIW7OHQTT6SVEWG2KRV` |

The vault's covenant: a three-venue allowlist, a 40% cap, a 90% exit ceiling, 150 bps of
minimum gain, and 12 ledgers between moves.

### Against the real Blend pool

The venues above are instruments with a dial on them. This one is not: the adapter
[`CDA75EEW…2FB2`](https://stellar.expert/explorer/testnet/contract/CDA75EEWKZP7DDXP7A7BYO7OYXRQTMCXGT2BUWZPEOTFE7NNOUOV2FB2)
points at Blend's live `TestnetV2` pool, and every number below is one it read from that
pool on-chain.

Blend's four reserves, read at ledger 6,463,232 — all of them above 92% utilisation, and
two of them **past the pool's own 95% ceiling**:

| Reserve | Utilisation | Supply APY |
|---|---|---|
| XLM | 92.42% | 182.20% |
| USDC | 94.77% | 30.30% |
| wETH | **99.16%** | 1427.44% |
| wBTC | **98.41%** | 1129.42% |

A reserve paying 1427% that you cannot exit is the exact thing the covenant's exit rule
is for, and it is live right now.

So: one vault, pointed at real Blend, and the only thing that changes is the owner's rule.

| Step | Result |
|---|---|
| Router tries to supply 200 XLM, exit ceiling at 90% | **refused** — `Error(Contract, #8) VenueTooUtilised`, because the pool is at 92.42% |
| Owner raises their own ceiling to 95% | [`636f30b0…7fdd`](https://stellar.expert/explorer/testnet/tx/636f30b074bcda19e19c9496e013096a15c5589038b6820eab5c4e179be77fdd) |
| The identical call, run again | [`cfe078ee…1ac4`](https://stellar.expert/explorer/testnet/tx/cfe078ee17008e981b1909f561ddcad55271c2c104e385677337cb4934b91ac4) — 200 XLM into Blend, 561,233,614 bTokens |
| Owner withdraws everything, unwinding Blend to do it | [`016e9f71…fd31`](https://stellar.expert/explorer/testnet/tx/016e9f71d7a7945e6680e85431bf5554c6bd21fe7e2f36237e32b3c8b84dfd31) |

Nothing about the pool changed between the refusal and the deposit. The owner moved the
line, and the contract followed the line.

Two details worth noticing, because they show this is a real pool and not a stub. The
adapter reported the position back as 2,000,001,155 stroops against the 2,000,000,000
supplied: interest, accrued in the minutes in between. And after a withdrawal of exactly
500 XLM, 1,731 stroops remained — yield earned between the contract reading the balance
and spending it. The owner asked for a number and got that number; the remainder is still
theirs and still withdrawable.

The adapter's own reads, straight from the chain: `apy_bps` returned 18220 and `util_bps`
returned 9242 — the same figures `keeper/src/rate.ts` computes off-chain, from two
implementations that never see each other's work.

Vault used above:
[`CB7GZE2X…ZBJ3`](https://stellar.expert/explorer/testnet/contract/CB7GZE2XTA6BG6RQHRTX4O7V43RI32G2ECWCHIINRZFCU6Y4HBBTZBJ3) ·
Blend pool: `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`

A full run, every step a real transaction:

| Step | Transaction |
|---|---|
| Router invests 400 XLM — exactly the 40% allowed | [`9b88da9d…ff99`](https://stellar.expert/explorer/testnet/tx/9b88da9da0e891bd753e93057ca0edf1fd7aab63b6eba4e640d4fa5b1d37ff99) |
| Router moves it to the venue paying 400 bps more | [`5cb0d24e…7dad`](https://stellar.expert/explorer/testnet/tx/5cb0d24eed2683749e3941d134e0b59353eb36531db879e4ad32eed1abc57dad) |
| Owner revokes the router | [`4aa30089…ea67`](https://stellar.expert/explorer/testnet/tx/4aa3008914d317683f999f08cb023e41ca2752316cc64ec4c93512fbc4c6ea67) |
| Owner withdraws all 1,000 XLM, unwinding the venue to do it | [`173e4969…8c71`](https://stellar.expert/explorer/testnet/tx/173e49695bf3ab8ea3ec16d369d551272721a8212a236c14a9ba6b9108a58c71) |

Straight after the revocation, the router tried to invest anyway and got
`Error(Contract, #3) NoDelegation`.

Reproduce all of it:

```bash
stellar contract build
./scripts/deploy-testnet.sh     # fresh keys, fresh contracts, funded and delegated
source deploy.env
./scripts/attack.sh             # every attack, against your own deployment
./scripts/demo.sh               # the legitimate flow, with hashes
```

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

Ten attacks, fired at the deployed contract on testnet. Not simulated locally — these are
calls to `CDYRQE2L…47UM`, and this is what the chain said:

```
$ ./scripts/attack.sh

  ✓ one stroop over the 40% cap                  #6  ConcentrationExceeded
  ✓ a venue the owner never approved             #5  VenueNotAllowed
  ✓ a venue at 95% it could not exit             #8  VenueTooUtilised
  ✓ a zero amount                                #10 AmountNotPositive
  ✓ a negative amount                            #10 AmountNotPositive
  ✓ more than the vault holds                    #11 InsufficientIdle
  ✓ divesting more than the position             #12 InsufficientPosition
  ✓ rebalancing a venue into itself              #13 SameVenue
  ✓ the router withdrawing to itself             refused: needs the owner
  ✓ the router loosening the rules               refused: needs the owner

  10 refused, 0 unexpected
```

**You will not find transaction hashes for those.** Soroban simulates before it submits,
so a call the contract would reject never reaches the ledger. The attack costs the
attacker a round trip and the owner nothing — which is the outcome you want, and also the
reason the only honest evidence here is a command you can run yourself.

The same rules are tested in Rust, where each attack is a named test that must fail:

```
attack_router_exceeds_concentration_cap         one stroop over the 40% cap
attack_router_uses_unapproved_venue             a venue advertising 50% yield, off the list
attack_router_enters_a_venue_it_could_not_exit  utilisation above the ceiling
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

And two for the promises: the owner withdraws in full while a live router holds a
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

It signs, too. Give it the router's key and a vault and it reads, decides and acts:

```
$ KEEPER_SECRET=S… VAULT=C… npm run keep

ledger 6463986 · vault CDYRQE…47UM · 300 XLM
  idle 200
  CCU4B7…64IC      5.00% apy   50.00% util  holding 100
  CAFNX4…7EYU      9.00% apy   50.00% util  holding 0
  CB74B7…XWFW     40.00% apy   95.00% util  holding 0  (above your exit ceiling)
  → invest: 1200000000 idle into 900 bps, 1200000000 of room under the cap
  ✓ https://stellar.expert/explorer/testnet/tx/9cef0652…f8d1
```

That transaction is real. The key it holds is the router's, never the owner's: it cannot
withdraw, cannot change the rules and cannot reach a venue the owner did not approve — and
not because this program is careful, but because the contract refuses it. `--dry-run`
decides without sending; `--watch` keeps going.

## Where it actually stands

Honest, because the hackathon scores what it can confirm and nothing else.

**Done.** The vault with its six rules and two guarantees, the Blend adapter, the keeper's
policy engine and its live read of the pool, three contracts deployed to testnet, a full
legitimate run with transaction hashes, ten attacks refused by the deployed contract, and
43 passing tests across Rust and TypeScript.

**Not done.** There is no web app yet. Nothing is audited. The `mock_venue` contracts pay
no yield and exist only to drive the rules to their edges. Only XLM has been supplied to
Blend; the other three reserves were read, not used.

**Next.** A page where the rules are controls instead of code.

## Licence

MIT.
