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
  [13]=SameVenue [14]=BadRules )

pass=0; fail=0

check() { # label expected_error_number  source  fn args...
  local label="$1" want="$2" src="$3"; shift 3
  local out num
  out=$(stellar contract invoke --id "$VAULT" --source "$src" --network "$NET" -- "$@" 2>&1)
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

echo
echo "Attacks on $VAULT"
echo

check "one stroop over the 40% cap"          6 router invest --venue "$SAFE"    --amount 4000000001
check "a venue the owner never approved"     5 router invest --venue "$OFFLIST" --amount 1000000
check "a venue at 95% it could not exit"     8 router invest --venue "$TRAP"    --amount 1000000
check "a zero amount"                       10 router invest --venue "$SAFE"    --amount 0
check "a negative amount"                   10 router invest --venue "$SAFE"    --amount -1
check "more than the vault holds"           11 router invest --venue "$SAFE"    --amount 99000000000
check "divesting more than the position"    12 router divest --venue "$SAFE"    --amount 99000000000
check "rebalancing a venue into itself"     13 router rebalance --from "$SAFE" --to "$SAFE" --amount 1000

needs_owner "the router withdrawing to itself"   router withdraw --amount 1000000
needs_owner "the router loosening the rules"     router set_rules --rules \
  "{\"venues\":[\"$OFFLIST\"],\"max_venue_bps\":10000,\"min_gain_bps\":0,\"max_util_bps\":10000,\"min_interval\":0}"

echo
printf '  %s refused, %s unexpected\n\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
