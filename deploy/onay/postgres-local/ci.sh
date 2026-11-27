#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_ENV:?Run this script in GitHub Actions}"
ONAY_PG_ADMIN_PASSWORD="$(openssl rand -hex 32)"
ONAY_PG_DEV_PASSWORD="$(openssl rand -hex 32)"
ONAY_PG_TEST_PASSWORD="$(openssl rand -hex 32)"
export ONAY_PG_ADMIN_PASSWORD ONAY_PG_DEV_PASSWORD ONAY_PG_TEST_PASSWORD
database_url="postgresql://onay_test_user:${ONAY_PG_TEST_PASSWORD}@127.0.0.1:55432/onay_test"

for value in "$ONAY_PG_ADMIN_PASSWORD" "$ONAY_PG_DEV_PASSWORD" "$ONAY_PG_TEST_PASSWORD" "$database_url"; do
  printf '::add-mask::%s\n' "$value"
done

system_identifier="$(bash "$(dirname -- "${BASH_SOURCE[0]}")/start.sh")"
printf 'DATABASE_URL=%s\nONAY_PG_SYSTEM_IDENTIFIER=%s\n' "$database_url" "$system_identifier" >> "$GITHUB_ENV"
