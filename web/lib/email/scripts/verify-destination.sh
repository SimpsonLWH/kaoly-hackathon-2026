#!/bin/bash
# Add an address to Cloudflare verified destination addresses (Email Routing), so Cloudflare Email Sending
# (free plan) can deliver to it, and add it to the brevane-email Worker's ALLOWED_TO list.
# Only needed when outbound stays on Cloudflare. With EMAIL_PROVIDER_OUTBOUND=resend this is not needed.
# Cloudflare mails a verification link to the address; the owner must click it before mail delivers.
# Usage: web/lib/email/scripts/verify-destination.sh judge@example.org [--status]
set -euo pipefail
ADDR=$(echo "${1:?usage: verify-destination.sh <email> [--status]}" | tr 'A-Z' 'a-z')
ACCOUNT=${CF_ACCOUNT_ID:-a0946d8937a3c95553306747154c9f44}
DIR=$(cd "$(dirname "$0")/../worker" && pwd)
npx -y wrangler whoami >/dev/null 2>&1 || true # refreshes the OAuth token
TOKEN=${CLOUDFLARE_API_TOKEN:-$(grep '^oauth_token' ~/Library/Preferences/.wrangler/config/default.toml | cut -d'"' -f2)}
API="https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/email/routing/addresses"

status() {
  curl -s -H "Authorization: Bearer $TOKEN" "$API?per_page=50" | python3 -c "
import json,sys
want='$ADDR'
for a in json.load(sys.stdin).get('result') or []:
    if a['email'].lower()==want: print('verified' if a.get('verified') else 'pending (link not clicked yet)'); break
else: print('not added')"
}

if [ "${2:-}" = "--status" ]; then status; exit 0; fi

if [ "$(status)" = "not added" ]; then
  curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "content-type: application/json" "$API" --data "{\"email\":\"$ADDR\"}" \
    | python3 -c "import json,sys;d=json.load(sys.stdin);print('added, verification mail sent' if d.get('success') else d.get('errors'))"
fi

# Worker allow-list: add the address to ALLOWED_TO in wrangler.toml and redeploy.
if ! grep -q "ALLOWED_TO = \".*$ADDR" "$DIR/wrangler.toml"; then
  sed -i '' -E "s/^ALLOWED_TO = \"([^\"]*)\"/ALLOWED_TO = \"\1,$ADDR\"/" "$DIR/wrangler.toml"
  (cd "$DIR" && npx -y wrangler deploy >/dev/null 2>&1) && echo "worker ALLOWED_TO updated"
fi
echo "status: $(status)"
echo "Also make sure EMAIL_OUTBOUND_ALLOWLIST on Vercel is unset or includes $ADDR."
