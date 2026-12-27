#!/usr/bin/env bash
# Deploys Covenant and its demo venues to Stellar testnet, from nothing.
#
# Testnet resets a few times a year and takes every contract with it. When that
# happens, run this: it mints fresh keys, funds them, redeploys everything and
# writes the new addresses to deploy.env.
#
#   ./scripts/deploy-testnet.sh
#
# Needs: stellar-cli v30+, and the contracts built (stellar contract build).
set -euo pipefail

NET=${NET:-testnet}
XLM=${XLM:-CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC}
OUT=${OUT:-deploy.env}
W=target/wasm32v1-none/release

[ -f "$W/covenant.wasm" ] || { echo "build first: stellar contract build"; exit 1; }

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }

say "keys"
for k in owner router stranger; do
  stellar keys generate "$k" --network "$NET" --fund --overwrite >/dev/null 2>&1 || true
  printf '  %-9s %s\n' "$k" "$(stellar keys address "$k")"
done
OWNER=$(stellar keys address owner)
ROUTER=$(stellar keys address router)
STRANGER=$(stellar keys address stranger)

venue() { # apy_bps util_bps
  stellar contract deploy --wasm "$W/mock_venue.wasm" --source owner --network "$NET" \
    -- --admin "$OWNER" --token "$XLM" --apy_bps "$1" --util_bps "$2" 2>/dev/null | tail -1
}

say "venues"
#                     apy    util    what it is for
SAFE=$(venue          500    5000)   # a plain, exitable venue
BETTER=$(venue        900    5000)   # pays 4 points more: a move worth making
TRAP=$(venue         4000    9500)   # pays 40% and you cannot get out
OFFLIST=$(venue      5000    1000)   # pays 50% and is not on the allowlist
printf '  %-9s %s\n' safe "$SAFE" better "$BETTER" trap "$TRAP" offlist "$OFFLIST"

say "vault"
# min_interval is 12 ledgers, about a minute, so the demo does not keep anyone
# waiting. A real covenant would set hours, not seconds.
RULES="{\"venues\":[\"$SAFE\",\"$BETTER\",\"$TRAP\"],\"max_venue_bps\":4000,\"min_gain_bps\":150,\"max_util_bps\":9000,\"min_interval\":12}"
VAULT=$(stellar contract deploy --wasm "$W/covenant.wasm" --source owner --network "$NET" \
  -- --owner "$OWNER" --token "$XLM" --rules "$RULES" 2>/dev/null | tail -1)
printf '  %-9s %s\n' vault "$VAULT"

say "funding and delegating"
stellar contract invoke --id "$VAULT" --source owner --network "$NET" \
  -- deposit --amount 10000000000 >/dev/null 2>&1
echo "  deposited 1,000 XLM"
stellar contract invoke --id "$VAULT" --source owner --network "$NET" \
  -- delegate --router "$ROUTER" --expires_at 999999999 >/dev/null 2>&1
echo "  router delegated"

cat > "$OUT" <<EOF
export NET=$NET
export XLM=$XLM
export OWNER=$OWNER
export ROUTER=$ROUTER
export STRANGER=$STRANGER
export SAFE=$SAFE
export BETTER=$BETTER
export TRAP=$TRAP
export OFFLIST=$OFFLIST
export VAULT=$VAULT
EOF

say "done — addresses in $OUT"
echo "  next: source $OUT && ./scripts/attack.sh"
