#!/usr/bin/env bash
# Fires every attack at the deployed vault and reports what the chain says.
#
#   source deploy.env && ./scripts/attack.sh
#
# Nothing here needs a key you do not already have, and nothing it does can
# succeed. Each line is a real call to the deployed contract on testnet.
#
# Note on what you will NOT see: transaction hashes. Soroban simulates before
# it submits, so a call the contract would reject never reaches the ledger and
# never gets a hash. That is the point — a blocked attack costs the attacker a
# round trip and the owner nothing.
set -u

NET=${NET:-testnet}
declare -A NAME=( [1]=NotOwner [2]=NotRouter [3]=NoDelegation [4]=DelegationExpired
  [5]=VenueNotAllowed [6]=ConcentrationExceeded [7]=GainTooSmall [8]=VenueTooUtilised
  [9]=CooldownActive [10]=AmountNotPositive [11]=InsufficientIdle [12]=InsufficientPosition
  [13]=SameVenue [14]=BadRules [15]=VenueHasFunds )

pass=0; fail=0

check() { # label expected_error_number  source  fn args...
  local label="$1" want="$2" src="$3"; shift 3
  local out num
  out=$(stellar contract invoke --id "$VAULT" --source "$src" --network "$NET" --send=no -- "$@" 2>&1)
  num=$(grep -oE 'Error\(Contract, #[0-9]+\)' <<<"$out" | grep -oE '[0-9]+' | head -1)
  if [ "${num:-}" = "$want" ]; then
    printf '  \033[32m✓\033[0m %-44s #%-2s %s\n' "$label" "$num" "${NAME[$num]}"
    pass=$((pass+1))
  else
    printf '  \033[31m✗\033[0m %-44s expected #%s, got: %s\n' "$label" "$want" "${num:-nothing — the call went through}"
    fail=$((fail+1))
  fi
}

needs_owner() { # label  source  fn args...
  local label="$1" src="$2"; shift 2
  local out
  out=$(stellar contract invoke --id "$VAULT" --source "$src" --network "$NET" -- "$@" 2>&1)
  if grep -qi "missing signing key for account $OWNER" <<<"$out"; then
    printf '  \033[32m✓\033[0m %-44s refused: needs the owner\n' "$label"
    pass=$((pass+1))
  else
    printf '  \033[31m✗\033[0m %-44s %s\n' "$label" "$(head -1 <<<"$out")"
    fail=$((fail+1))
  fi
}

# These two must try to sign, not simulate: simulation does not check
# signatures. The missing key stops them before anything is sent.
needs_router() { # label  source  fn args...
  local label="$1" src="$2"; shift 2
  local out
  out=$(stellar contract invoke --id "$VAULT" --source "$src" --network "$NET" -- "$@" 2>&1)
  if grep -qi "missing signing key for account $ROUTER" <<<"$out"; then
    printf '  \033[32m✓\033[0m %-44s refused: needs the router\n' "$label"
    pass=$((pass+1))
  else
    printf '  \033[31m✗\033[0m %-44s %s\n' "$label" "$(head -1 <<<"$out")"
    fail=$((fail+1))
  fi
}

read_vault() { # fn args...
  stellar contract invoke --id "$VAULT" --source router --network "$NET" --send=no -- "$@" 2>/dev/null | tr -d '"'
}

# Every router attack needs a router the owner has delegated: without one, each
# is refused with #3 NoDelegation and proves nothing about the rule it aims at.
# demo.sh revokes the router at its end, so run this before demo.sh.
DELEG=$(read_vault delegation)
if ! grep -q "$ROUTER" <<<"$DELEG"; then
  echo "This vault has no live delegation to the router ($DELEG)."
  echo "Run this before demo.sh, which revokes it, or delegate again:"
  echo "  stellar contract invoke --id \$VAULT --source owner --network \$NET -- delegate --router \$ROUTER --expires_at <ledger>"
  exit 1
fi

# The cap attack is sized from the vault as it stands, so it stays one stroop
# over the cap however much the demo has moved since.
TOTAL=$(read_vault total)
CAP=$(read_vault rules | grep -oE '"?max_venue_bps"?:[0-9]+' | grep -oE '[0-9]+$')
HELD=$(read_vault position --venue "$SAFE")
OVER=$(( TOTAL * CAP / 10000 - HELD + 1 ))
IN_BETTER=$(read_vault position --venue "$BETTER")

# Two attacks only mean something while a venue holds money. On a vault that
# has not invested yet they are skipped, not counted; demo.sh runs both.
skip() { printf '  \033[2m–\033[0m %-44s skipped: no venue holds money yet\n' "$1"; }

echo
echo "Attacks on $VAULT"
echo

check "one stroop over the cap"              6 router invest --venue "$SAFE"    --amount "$OVER"
check "a venue the owner never approved"     5 router invest --venue "$OFFLIST" --amount 1000000
check "a venue at 95% it could not exit"     8 router invest --venue "$TRAP"    --amount 1000000
check "a zero amount"                       10 router invest --venue "$SAFE"    --amount 0
check "a negative amount"                   10 router invest --venue "$SAFE"    --amount -1
check "more than the vault holds"           11 router invest --venue "$SAFE"    --amount 99000000000
check "divesting more than the position"    12 router divest --venue "$SAFE"    --amount 99000000000
check "rebalancing a venue into itself"     13 router rebalance --from "$SAFE" --to "$SAFE" --amount 1000
if [ "${IN_BETTER:-0}" -gt 0 ]; then
  check "moving to a venue that pays less"       7 router rebalance --from "$BETTER" --to "$SAFE" --amount 1000
  check "dropping a venue that holds money"     15 owner set_rules --rules \
    "{\"venues\":[\"$SAFE\"],\"max_venue_bps\":4000,\"min_gain_bps\":150,\"max_util_bps\":9000,\"min_interval\":12}"
else
  skip "moving to a venue that pays less"
  skip "dropping a venue that holds money"
fi

# The signature checks come last: simulation does not check signatures, so the
# call must otherwise pass every rule. A router move in the last few ledgers
# would refuse it on the cooldown first, so wait that out.
LAST=$(read_vault last_move)
GAP=$(read_vault rules | grep -oE 'min_interval:[0-9]+' | grep -oE '[0-9]+$')
NOW=$(curl -s -X POST https://soroban-testnet.stellar.org -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | grep -oE '"sequence":[0-9]+' | grep -oE '[0-9]+')
if [ "${LAST:-0}" -gt 0 ] && [ $((NOW - LAST)) -lt "${GAP:-0}" ]; then
  WAIT=$(( (GAP - (NOW - LAST)) * 6 + 6 ))
  printf '  \033[2m(the router moved %s ledgers ago; waiting %ss for the cooldown)\033[0m\n' $((NOW - LAST)) "$WAIT"
  sleep "$WAIT"
fi

needs_router "a stranger posing as the router"     stranger invest --venue "$SAFE" --amount 1000000
needs_owner "the router withdrawing to itself"   router withdraw --amount 1000000
# Every current venue kept, so the only thing wrong with the call is who signs it.
needs_owner "the router loosening the rules"     router set_rules --rules \
  "{\"venues\":[\"$SAFE\",\"$BETTER\",\"$TRAP\",\"$OFFLIST\"],\"max_venue_bps\":10000,\"min_gain_bps\":0,\"max_util_bps\":10000,\"min_interval\":0}"

echo
printf '  %s refused, %s unexpected\n\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
