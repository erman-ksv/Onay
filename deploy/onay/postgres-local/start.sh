#!/usr/bin/env bash
set -euo pipefail

: "${ONAY_PG_ADMIN_PASSWORD:?Set ONAY_PG_ADMIN_PASSWORD}"
: "${ONAY_PG_DEV_PASSWORD:?Set ONAY_PG_DEV_PASSWORD}"
: "${ONAY_PG_TEST_PASSWORD:?Set ONAY_PG_TEST_PASSWORD}"

if [[ -n "${DOCKER_HOST:-}" && "$DOCKER_HOST" != unix:///* ]]; then
  printf '%s\n' "Onay local PostgreSQL requires a local Docker Unix socket." >&2
  exit 1
fi
context="$(docker context show)"
endpoint="$(docker context inspect --format '{{.Endpoints.docker.Host}}' "$context")"
if [[ "$endpoint" != unix:///* || ! -S "${endpoint#unix://}" ||
      ( -n "${DOCKER_HOST:-}" && "$DOCKER_HOST" != "$endpoint" ) ]]; then
  printf '%s\n' "The selected Docker context must resolve to the local Unix socket." >&2
  exit 1
fi

unset DOCKER_HOST DOCKER_CONTEXT DOCKER_TLS DOCKER_TLS_VERIFY DOCKER_CERT_PATH
compose_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
compose=(docker --host "$endpoint" compose --project-name onay-local-pg16
  --env-file /dev/null --file "$compose_dir/compose.local.yaml")

"${compose[@]}" up -d --wait >&2
control_data="$("${compose[@]}" exec -T --user postgres -e LC_ALL=C db pg_controldata /var/lib/postgresql/data)"
system_identifier="$(awk -F ': *' '/^Database system identifier:/ { print $2 }' <<< "$control_data")"
if [[ ! "$system_identifier" =~ ^[1-9][0-9]{0,19}$ ]]; then
  printf '%s\n' "Cannot identify the PostgreSQL data directory in the local Compose project." >&2
  exit 1
fi
printf '%s\n' "$system_identifier"
