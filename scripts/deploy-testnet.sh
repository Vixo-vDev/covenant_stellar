#!/usr/bin/env bash
# Deploys Covenant and its demo venues to Stellar testnet, from nothing.
#
# Testnet resets a few times a year and takes every contract with it. When that
# happens, run this: it funds the keys (minting any that are missing), redeploys
# everything and writes the new addresses to deploy.env.
#
#   ./scripts/deploy-testnet.sh                # keep the keys you have
#   FRESH_KEYS=1 ./scripts/deploy-testnet.sh   # new owner, router and stranger
#
# Three vaults come out of it:
#   VAULT      four test venues, for attack.sh and demo.sh
#   VAULTB     the live Blend XLM reserve alone, for demo-blend.sh
#   VAULTSHOW  Blend's live XLM reserve and two test venues: what the web opens on
#
# Needs: stellar-cli v30+, and the contracts built (stellar contract build).
set -euo pipefail

NET=${NET:-testnet}
XLM=${XLM:-CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC}
OUT=${OUT:-deploy.env}
W=target/wasm32v1-none/release
# Blend v2's TestnetV2 pool and the three non-XLM assets it lends.
POOL=${POOL:-CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF}
USDC=${USDC:-CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU}
WETH=${WETH:-CAZAQB3D7KSLSNOSQKYD2V4JP5V2Y3B4RDJZRLBFCCIXDCTE3WHSY3UE}
WBTC=${WBTC:-CAP5AMC2OHNVREO66DFIN6DHJMPOBAJ2KCDDIMFBR7WWJH5RZBFM3UEI}

[ -f "$W/covenant.wasm" ] || { echo "build first: stellar contract build"; exit 1; }

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }

say "keys"
for k in owner router stranger; do
  if [ -z "${FRESH_KEYS:-}" ] && stellar keys address "$k" >/dev/null 2>&1; then
    stellar keys fund "$k" --network "$NET" >/dev/null 2>&1 || true
  else
    stellar keys generate "$k" --network "$NET" --fund --overwrite >/dev/null 2>&1 || true
  fi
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

adapter() { # asset
  stellar contract deploy --wasm "$W/blend_venue.wasm" --source owner --network "$NET" \
    -- --pool "$POOL" --asset "$1" 2>/dev/null | tail -1
}

say "Blend adapters"
BLENDV=$(adapter "$XLM")
BLEND_USDC=$(adapter "$USDC")
BLEND_wETH=$(adapter "$WETH")
BLEND_wBTC=$(adapter "$WBTC")
printf '  %-9s %s\n' xlm "$BLENDV" usdc "$BLEND_USDC" weth "$BLEND_wETH" wbtc "$BLEND_wBTC"

vault() { # rules-json
  stellar contract deploy --wasm "$W/covenant.wasm" --source owner --network "$NET" \
    -- --owner "$OWNER" --token "$XLM" --rules "$1" 2>/dev/null | tail -1
}
as_owner()  { stellar contract invoke --id "$1" --source owner  --network "$NET" -- "${@:2}" >/dev/null 2>&1; }
as_router() { stellar contract invoke --id "$1" --source router --network "$NET" -- "${@:2}" >/dev/null 2>&1; }
LEDGER=$(curl -s -X POST https://soroban-testnet.stellar.org -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' | grep -oE '"sequence":[0-9]+' | grep -oE '[0-9]+')
MONTH=$((LEDGER + 518400))   # about thirty days of ledgers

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

say "Blend vault"
# The exit ceiling starts at 90%, under the pool's utilisation: demo-blend.sh
# shows the refusal, then the owner raising their own line.
VAULTB=$(vault "{\"venues\":[\"$BLENDV\"],\"max_venue_bps\":4000,\"min_gain_bps\":150,\"max_util_bps\":9000,\"min_interval\":12}")
as_owner "$VAULTB" deposit --amount 5000000000
as_owner "$VAULTB" delegate --router "$ROUTER" --expires_at "$MONTH"
printf '  %-9s %s  (500 XLM, router delegated)\n' vaultb "$VAULTB"

say "the vault the web opens on"
# The vault holds XLM, so only Blend's XLM reserve goes on its list; the other
# three adapters are deployed for their rates (npm run survey reads them).
VAULTSHOW=$(vault "{\"venues\":[\"$BLENDV\",\"$SAFE\",\"$BETTER\"],\"max_venue_bps\":4000,\"min_gain_bps\":150,\"max_util_bps\":9000,\"min_interval\":12}")
as_owner "$VAULTSHOW" deposit --amount 5000000000
as_owner "$VAULTSHOW" delegate --router "$ROUTER" --expires_at "$MONTH"
as_router "$VAULTSHOW" invest --venue "$BETTER" --amount 1500000000
printf '  %-9s %s  (500 XLM, 150 at work, router delegated to ledger %s)\n' show "$VAULTSHOW" "$MONTH"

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
export POOL=$POOL
export BLENDV=$BLENDV
export BLEND_USDC=$BLEND_USDC
export BLEND_wETH=$BLEND_wETH
export BLEND_wBTC=$BLEND_wBTC
export VAULTB=$VAULTB
export VAULTSHOW=$VAULTSHOW
EOF

say "done — addresses in $OUT"
echo "  next: source $OUT && ./scripts/attack.sh"
