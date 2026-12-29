<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-light-text.png">
  <img src="docs/img/logo-dark-text.png" alt="Covenant" width="260">
</picture>

# Covenant

[![CI](https://github.com/Vixo-vDev/covenant_stellar/actions/workflows/ci.yml/badge.svg)](https://github.com/Vixo-vDev/covenant_stellar/actions/workflows/ci.yml)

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

**Live:** https://covenant-stellar-gamma.vercel.app — reads the testnet vault with no
wallet. [Open it with `?try=1`](https://covenant-stellar-gamma.vercel.app/?try=1) to get a
throwaway vault of your own and act on it, still without a wallet.

**Demo video (2:22):** https://youtu.be/GPSxqvJ8ssQ

[![The Covenant home page, live on Stellar testnet](docs/img/home.png)](https://covenant-stellar-gamma.vercel.app)

## Try it

The interface is a web app in `web/`, deployed at the link above. Locally, it opens on a
live testnet vault, reads the chain without a wallet, and signs with Freighter or any wallet the Stellar Wallets Kit supports.

```bash
cd web && npm install
npm run dev                  # against testnet: the vault below, real reads, real signing
VITE_MOCK=1 npm run dev      # a simulated vault in the browser: no wallet, no network
```

**Try it without a wallet.** The button under the hero, or opening the page with `?try=1`,
mints a throwaway testnet key in your browser, funds it from Friendbot and deploys a vault
of your own from the same code and rules, with a test router delegated to it. Every
deposit, rule change, delegation, revocation and withdrawal you make there is a real
testnet transaction, and in Venues "Move here as the bot" signs the router's invest, so you
watch the contract accept a move within the rules and refuse one that breaks them. The keys
live in that tab only. If Friendbot is down, the page offers the simulated vault instead.

An assistant in the corner answers newcomers' questions from four user guides, each in
English and Spanish (PDF, in `web/public/docs`). It answers in the language the user writes
in, from that language's guides, and keeps the last messages of the conversation as context.
On Vercel it writes its answers with Gemini's free tier through `api/chat.ts`, with the key
in the `GEMINI_API_KEY` environment variable; without a key it quotes the guides.

Four pages: an overview with the receipts, your position, the venues the rules allow, and
the covenant itself, where each rule is a control you drag and then sign. Every refusal
the contract can return is explained in English and Spanish.

## Live on testnet

The web opens on
[`CCELBRGD…4ZJE`](https://stellar.expert/explorer/testnet/contract/CCELBRGDOFWULXSGGURG6VIUVE3OTVHUJYUVMPVWOCFNUAFBUMFF4ZJE):
500 XLM, three venues on its list (Blend's live XLM reserve and two test venues), and a
router delegated for a month. The keeper moved 200 of it into the test venue paying 9%;
the other 300 sit free in the vault. Blend's XLM reserve is lent out past this vault's 90%
exit ceiling, so the keeper leaves it alone. The vault holds XLM, so Blend's USDC, wETH and
wBTC reserves are not on its list: they lend other assets and could not take its deposits.

The vault the attacks run against, holding 1,000 XLM with 400 of it in the 900 bps venue:

| | |
|---|---|
| Vault | [`CAKET6D4PQWXUMTIIBDI67VI4PFJAUM55OCQBBGO4TPLEX4RNM6BMOHG`](https://stellar.expert/explorer/testnet/contract/CAKET6D4PQWXUMTIIBDI67VI4PFJAUM55OCQBBGO4TPLEX4RNM6BMOHG) |
| Venue, 500 bps | `CCBGDMNA2G3GPC2EDFHRXJM2B7W5JJVEVXUHPQIHPKFEM3T4F7DJMPKU` |
| Venue, 900 bps | `CA5M7XHVPRBKF57UCYAMLUZG5AIHLO4RFZFD7UPEYWOSUTPPNJO7VEPW` |
| Venue, 4000 bps at 95% utilisation | `CBRYIEROA6BRPFGFDP42VILVKVDANTDAO25WAYUW6FVSC5QJJTOWAQQZ` |
| Venue, 5000 bps, off the allowlist | `CCLASQA2JVAKONU6BHR62PTQFMXIM3XBG636QOKMVAQ3K44NFOH4MX4R` |

The vault's covenant: a three-venue allowlist, a 40% cap, a 90% exit ceiling, 150 bps of
minimum gain, and 12 ledgers between moves.

### Against the real Blend pool

The venues above are instruments with a dial on them. This one is not: the adapter
[`CDQLAS4R…DSW6`](https://stellar.expert/explorer/testnet/contract/CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6)
points at Blend's live `TestnetV2` pool, and every number below is one it read from that
pool on-chain.

Blend's four reserves, read on-chain at ledger 6,495,517. Three are lent out past a 90%
exit ceiling, and two of those **past the pool's own 95% ceiling**:

| Reserve | Utilisation | Supply APY |
|---|---|---|
| XLM | 92.49% | 182.62% |
| USDC | 83.92% | 18.30% |
| wETH | **97.01%** | 834.38% |
| wBTC | **98.60%** | 1181.44% |

A reserve paying 1181% that you cannot exit is the exact thing the covenant's exit rule
is for, and it is live right now. These numbers move by the hour; `npm run survey` in
`keeper/` reads them again.

So: one vault, pointed at real Blend, and the only thing that changes is the owner's rule.

| Step | Result |
|---|---|
| Router tries to supply 200 XLM, exit ceiling at 90% | **refused** — `Error(Contract, #8) VenueTooUtilised`, because the pool is at 92.44% |
| Owner raises their own ceiling to 95% | [`f1e45600…4a1c`](https://stellar.expert/explorer/testnet/tx/f1e45600326d47b099c3f0c4542dd7ee038a56e7c1d815a88d3032b095a84a1c) |
| The identical call, run again | [`5d561eb9…0596`](https://stellar.expert/explorer/testnet/tx/5d561eb9464bf55bc59fd5d61d87270da0b6dce85891bf8316548fde8ea60596) — 200 XLM into Blend, 558,356,068 bTokens |
| Owner withdraws everything, unwinding Blend to do it | [`26e8b91f…b2e2`](https://stellar.expert/explorer/testnet/tx/26e8b91fa409f028068998494c227ec7f06f00c81589d88adeb3d80db5deb2e2) |

Nothing about the pool changed between the refusal and the deposit. The owner moved the
line, and the contract followed the line.

Two details worth noticing, because they show this is a real pool and not a stub. The
owner asked for the vault's whole balance, 5,000,020,234 stroops, and 576 stroops remained
afterwards: interest Blend paid between the balance being read and the withdrawal landing.
The remainder is still theirs and still withdrawable.

And the same drift is why the interface and the keeper widen the resource budget that
simulation measures before they sign (`keeper/src/pad.ts`). Our first full withdrawal from
Blend failed on the ledger because the pool wrote 1,612 bytes where simulation had
measured 1,584 a few seconds earlier. A failed transaction moves nothing, but it still
costs its fee, so the budget now carries room for a pool that keeps moving.

The XLM adapter's own reads, straight from the chain at ledger 6,481,600: `apy_bps`
returned 18233 and `util_bps` returned 9244 — the same figures `keeper/src/rate.ts` computes off-chain, from two
implementations that never see each other's work.

Each depositor's share of the adapter is its own: the adapter counts the bTokens each
vault's deposits minted and pays out only against them, and only to that vault, signing.

Vault used above:
[`CAXQGTRH…5WYN`](https://stellar.expert/explorer/testnet/contract/CAXQGTRHO3MF6ZKZAQFKNRANNY3ZDIE6A3GSNWCBVSXEB6CXY3EL5WYN) ·
Blend pool: [`CCEBVDYM…44HGF`](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF)

A full run, every step a real transaction:

| Step | Transaction |
|---|---|
| Router invests 400 XLM — exactly the 40% allowed | [`6cfaad5b…1ebb`](https://stellar.expert/explorer/testnet/tx/6cfaad5b6aeee66cb0237e0a3a379c9a1896a3735ade35214bd89315a4d41ebb) |
| Router moves it to the venue paying 400 bps more | [`dd25f9c9…5174`](https://stellar.expert/explorer/testnet/tx/dd25f9c9ebf4ffb71916fbc4d674837e9114c39118033a50174047593b8f5174) |
| Owner revokes the router | [`3ec81d01…ec1d`](https://stellar.expert/explorer/testnet/tx/3ec81d0151e5fdae21477bd3b89ece35aa827f4a0019a140d3fb2ca03f60ec1d) |
| Owner withdraws all 1,000 XLM, unwinding the venue to do it | [`a871df7a…7022`](https://stellar.expert/explorer/testnet/tx/a871df7adc44f98f3cbdecb0502f14a76db6b596e278fe0f32c8367195c57022) |

Straight after the revocation, the router tried to invest anyway and got
`Error(Contract, #3) NoDelegation`.

Reproduce all of it:

```bash
stellar contract build
./scripts/deploy-testnet.sh     # funds the keys, deploys three vaults, delegates
source deploy.env
./scripts/attack.sh             # every attack, against your own deployment
./scripts/demo.sh               # the legitimate flow, with hashes (revokes the router at the end)
./scripts/demo-blend.sh         # the same vault against live Blend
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

Blend's `TestnetV2` wBTC reserve, read over Soroban RPC on **Stellar testnet**: 13.64 wBTC
supplied against 13.45 borrowed, **98.60% lent out**, past even the pool's own 95% ceiling.
Of every 100 a depositor puts in, about 1 is there to take back out. It pays 1181% to
suppliers, and nothing tells them that before they go in.

Covenant reads that number itself, before it enters, and stops at the line you drew. Here
is the keeper doing exactly that against the live pool, for all four reserves — read-only,
no keys, no signing:

```
$ npm run survey

Blend TestnetV2, read live. A vault holding 100 of each asset, with the default
covenant (cap 40.00%, exit ceiling 90.00%):

  reserve          supplied        borrowed   lent out  pool max   supply APY   Covenant
  XLM     203,941,290.89  188,638,392.27     92.49%    95.00%      182.62%   stays out
  USDC        361,512.48      303,395.95     83.92%    95.00%       18.30%   would go in
  wETH             248.7          241.28     97.01%    95.00%      834.38%   stays out
  wBTC             13.64           13.45     98.60%    95.00%     1181.44%   stays out

ledger 6495517. "stays out" means lent out past the exit ceiling: you could get in,
and not back out.
```

1181% on the table, and the answer is no; 18% in a reserve you can still leave, and the
answer is yes. The rule is not against yield. It is against being stuck.

## The proof

Thirteen attacks, fired at the deployed contract on testnet. Not simulated locally — these
are calls to `CAKET6D4…MOHG`, and this is what the chain said on December 28:

```
$ ./scripts/attack.sh

  ✓ one stroop over the cap                      #6  ConcentrationExceeded
  ✓ a venue the owner never approved             #5  VenueNotAllowed
  ✓ a venue at 95% it could not exit             #8  VenueTooUtilised
  ✓ a zero amount                                #10 AmountNotPositive
  ✓ a negative amount                            #10 AmountNotPositive
  ✓ more than the vault holds                    #11 InsufficientIdle
  ✓ divesting more than the position             #12 InsufficientPosition
  ✓ rebalancing a venue into itself              #13 SameVenue
  ✓ moving to a venue that pays less             #7  GainTooSmall
  ✓ dropping a venue that holds money            #15 VenueHasFunds
  ✓ a stranger posing as the router              refused: needs the router
  ✓ the router withdrawing to itself             refused: needs the owner
  ✓ the router loosening the rules               refused: needs the owner

  13 refused, 0 unexpected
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
permission and the funds sit in a venue, and revocation takes effect at once. The rest
guard the promises' edges: a venue that cannot pay does not block the withdrawal, a venue
still holding money cannot be dropped from the list, a stranger cannot pull a vault's
position out of the Blend adapter, and 800 random router moves never lose or leak a stroop.

```bash
cargo test                       # the three contracts
cd keeper && npm test            # the router bot
cd web && npx vitest run src/test # the interface's copy and preview
```

120 tests: 35 on the vault, 12 on the Blend adapter, 1 on the mock venue, 24 on the keeper,
48 on the web (10 on the interface, 38 on the assistant).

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
$ KEEPER_SECRET=S… VAULT=C… npm run keep -- --dry-run

ledger 6495496 · vault CCELBR…4ZJE · 500 XLM
  idle 300
  CDQLAS…DSW6    182.62% apy   92.49% util  holding 0  (above your exit ceiling)
  CCBGDM…MPKU      5.00% apy   50.00% util  holding 0
  CA5M7X…VEPW      9.00% apy   50.00% util  holding 200
  → invest: 2000000000 idle into 500 bps, 2000000000 of room under the cap
  (dry run, nothing sent)
```

The 9% venue is at its 40% cap, so the next best room is the 5% one. Without `--dry-run`
it signs and sends: the 200 XLM in the 9% venue got there that way, in
[`1b317a3b…ec35`](https://stellar.expert/explorer/testnet/tx/1b317a3b33bdc31aa3764dab6e63f068938c7c5c707664e2b6cc54c8c910ec35). The key it holds is the router's, never the owner's: it cannot
withdraw, cannot change the rules and cannot reach a venue the owner did not approve — and
not because this program is careful, but because the contract refuses it. `--dry-run`
decides without sending; `--watch` keeps going. Started with the owner's key, it refuses
to run at all.

## Where it actually stands

Honest, because the hackathon scores what it can confirm and nothing else.

**Done.** The vault with its six rules and two guarantees, the Blend adapter, the keeper's
policy engine and its live read of the pool, three contracts deployed to testnet, a full
legitimate run with transaction hashes, thirteen attacks refused by the deployed contract,
120 passing tests across Rust and TypeScript, and the web app: the rules as controls,
signed from a wallet, in English and Spanish.

**Not done.** Nothing is audited. The `mock_venue` contracts pay no yield and exist only to
drive the rules to their edges. The vaults hold XLM, so only Blend's XLM reserve is on
their lists; the other three reserves are read by the survey, never used. The contract
itself does not yet check that a venue lends the vault's own asset: today the owner's
allowlist is what keeps a USDC reserve away from an XLM vault.

**Next.** A venue's asset checked against the vault's at `set_rules`, and a vault in an
asset whose pool has room to exit.

## Licence

MIT, see [LICENSE](LICENSE).
