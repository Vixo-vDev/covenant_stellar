#!/usr/bin/env bash
# The legitimate flow, end to end on testnet, printing a hash for every step.
#
#   source deploy.env && ./scripts/demo.sh
#
# Everything here is a real transaction on a real network. Follow any hash to
# stellar.expert and you will find it.
set -euo pipefail
NET=${NET:-testnet}

hash() { grep -oE '[0-9a-f]{64}' <<<"$1" | head -1; }
call() { stellar contract invoke --id "$VAULT" --source "$1" --network "$NET" -- "${@:2}" 2>&1; }
# Simulated only: these show a refusal and must never be sent.
refused() { stellar contract invoke --id "$VAULT" --source "$1" --network "$NET" --send=no -- "${@:2}" 2>&1 \
  | grep -oE 'Error\(Contract, #[0-9]+\)' | head -1; }
read_() { stellar contract invoke --id "$VAULT" --source owner --network "$NET" --send=no -- "$@" 2>&1 | tail -1; }
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
tx()   { printf '  %s\n  https://stellar.expert/explorer/%s/tx/%s\n' "$1" "$NET" "$2"; }

step "1. The vault holds $(read_ total) stroops, none of it at work"

step "2. The router invests 400 XLM — exactly the 40% the owner allows"
H=$(hash "$(call router invest --venue "$SAFE" --amount 4000000000)")
tx "invested, and one stroop more would have been refused" "$H"
echo "  safe now holds $(read_ position --venue "$SAFE")"

step "3. A better venue appears. The router moves the money there"
echo "  waiting out the cooldown the owner set..."
sleep 70
H=$(hash "$(call router rebalance --from "$SAFE" --to "$BETTER" --amount 4000000000)")
tx "moved from 500 bps to 900 bps" "$H"
echo "  safe $(read_ position --venue "$SAFE") · better $(read_ position --venue "$BETTER")"
echo "  the router tries to move it back, to the venue paying less: $(refused router rebalance --from "$BETTER" --to "$SAFE" --amount 1000)  GainTooSmall"
echo "  the owner tries to drop the venue holding it from the list: $(refused owner set_rules --rules "{\"venues\":[\"$SAFE\"],\"max_venue_bps\":4000,\"min_gain_bps\":150,\"max_util_bps\":9000,\"min_interval\":12}")  VenueHasFunds"

step "4. The owner revokes the router"
H=$(hash "$(call owner revoke)")
tx "revoked" "$H"
echo -n "  the router tries to act anyway: "
OUT=$(call router invest --venue "$SAFE" --amount 1000000 || true)
grep -oE 'Error\(Contract, #[0-9]+\)' <<<"$OUT" | head -1 | sed 's/$/  NoDelegation/'

step "5. The owner withdraws everything, unwinding the venue to do it"
H=$(hash "$(call owner withdraw --amount 10000000000)")
tx "withdrew 1,000 XLM" "$H"
echo "  the vault now holds $(read_ total), better holds $(read_ position --venue "$BETTER")"

printf '\n\033[1mdone\033[0m\n\n'
