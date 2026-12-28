#!/usr/bin/env bash
# The same vault against Blend's live TestnetV2 pool, printing a hash for every step.
#
#   source deploy.env && ./scripts/demo-blend.sh
#
# VAULTB starts with an exit ceiling of 90%, under the pool's own utilisation,
# so the router's first try is refused. The owner then raises their own line
# and the identical call goes through. Run it once per deployment: after it,
# the ceiling is already raised.
set -euo pipefail
NET=${NET:-testnet}

hash() { grep -oE '[0-9a-f]{64}' <<<"$1" | head -1; }
call() { stellar contract invoke --id "$VAULTB" --source "$1" --network "$NET" -- "${@:2}" 2>&1; }
read_() { stellar contract invoke --id "$2" --source owner --network "$NET" --send=no -- "${@:3}" 2>&1 | tail -1 | tr -d '"'; }
# Simulated only: shows the refusal and is never sent.
refused() { stellar contract invoke --id "$VAULTB" --source router --network "$NET" --send=no -- "$@" 2>&1 \
  | grep -oE 'Error\(Contract, #[0-9]+\)' | head -1; }
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
tx()   { printf '  %s\n  https://stellar.expert/explorer/%s/tx/%s\n' "$1" "$NET" "$2"; }
rules() { printf '{"venues":["%s"],"max_venue_bps":4000,"min_gain_bps":150,"max_util_bps":%s,"min_interval":12}' "$BLENDV" "$1"; }

UTIL=$(read_ - "$BLENDV" util_bps)
APY=$(read_ - "$BLENDV" apy_bps)
step "1. Blend's XLM reserve is $UTIL bps lent out and pays $APY bps"

if read_ - "$VAULTB" rules | grep -q 'max_util_bps:9000'; then
step "2. The router tries to supply 200 XLM; the owner's exit ceiling is 9000 bps"
echo "  $(refused invest --venue "$BLENDV" --amount 2000000000)  VenueTooUtilised"
fi

step "3. The owner raises their own ceiling to 9500 bps"
if read_ - "$VAULTB" rules | grep -q 'max_util_bps:9500'; then
  echo "  already raised on this deployment"
else
  H=$(hash "$(call owner set_rules --rules "$(rules 9500)")")
  tx "rules changed by the owner" "$H"
fi

step "4. The identical call, run again"
# The room under the 40% cap, so dust left by an earlier run does not tip it over.
ROOM=$(( $(read_ - "$VAULTB" total) * 4000 / 10000 - $(read_ - "$VAULTB" position --venue "$BLENDV") ))
AMOUNT=$(( ROOM < 2000000000 ? ROOM : 2000000000 ))
if [ "$AMOUNT" -gt 10000000 ]; then
  H=$(hash "$(call router invest --venue "$BLENDV" --amount "$AMOUNT")")
  tx "$AMOUNT stroops into Blend" "$H"
else
  echo "  already invested up to the cap"
fi
echo "  the adapter holds $(read_ - "$BLENDV" share_of --owner "$VAULTB") bTokens for this vault"
echo "  and reports $(read_ - "$VAULTB" position --venue "$BLENDV") stroops"

step "5. The owner withdraws everything, unwinding Blend to do it"
# A pool accrues interest every ledger, so a withdrawal of the exact total can
# write more on the ledger than simulation measured, and the CLI cannot widen
# the budget it simulated. The web and the keeper can, and do (keeper/src/pad.ts).
# Here the owner leaves 1,000 stroops behind and, if the ledger still asks for
# more than was measured, simulates again and resends: a failed transaction
# moves nothing, so resending cannot withdraw twice.
for try in 1 2 3; do
  TOTAL=$(read_ - "$VAULTB" total)
  OUT=$(call owner withdraw --amount "$((TOTAL - 1000))") || true
  if ! grep -q "submission failed" <<<"$OUT"; then break; fi
  echo "  the ledger wanted a larger budget than simulated; trying again ($try)"
done
grep -q "submission failed" <<<"$OUT" && { echo "  still refused for budget after three tries"; exit 1; }
H=$(hash "$OUT")
tx "withdrew $((TOTAL - 1000)) of $TOTAL stroops" "$H"
echo "  the vault now holds $(read_ - "$VAULTB" total) stroops; Blend holds $(read_ - "$VAULTB" position --venue "$BLENDV") for it"

printf '\n\033[1mdone\033[0m\n\n'
