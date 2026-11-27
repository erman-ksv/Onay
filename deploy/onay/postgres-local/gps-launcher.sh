#!/usr/bin/env bash
set -euo pipefail
umask 077

socket=/var/run/postgresql
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.." && pwd)

stop_isolated_server() {
  local status=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [[ -n "$isolated_server_pid" ]]; then
    if [[ "$(jobs -pr)" == "$isolated_server_pid" ]]; then
      if [[ -f "$isolated_data/postmaster.pid" ]]; then
        "$isolated_bin/pg_ctl" -D "$isolated_data" -w -t 15 -m fast stop >>"$isolated_data/../stop.log" 2>&1 || status=1
      else
        kill -TERM "$isolated_server_pid" 2>/dev/null || true
      fi
    fi
    wait "$isolated_server_pid" 2>/dev/null || true
  fi
  exit "$status"
}

run_isolated() {
  local scratch=$1 bin=$2 data uid_name pid identifier socket_id
  data="$scratch/data"
  uid_name=$(id -un)
  [[ "$scratch" =~ ^/tmp/onay-gps\.[a-zA-Z0-9]+$ && ! -e "$data" ]]
  [[ "$uid_name" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ && "$(id -u)" != 0 ]]
  [[ "$(readlink /proc/self/ns/net)" != "$(cat "$scratch/parent-net")" ]]
  [[ "$(readlink /proc/self/ns/mnt)" != "$(cat "$scratch/parent-mnt")" ]]
  [[ "$(stat -Lc '%d:%i' "$socket")" == "$(stat -Lc '%d:%i' "$scratch/socket")" ]]
  [[ -z "$(find "$socket/" -mindepth 1 -maxdepth 1 -print -quit)" ]]
  [[ "$(ip -brief link show | wc -l)" == 1 ]]

  while IFS= read -r variable; do
    case "$variable" in PG[A-Z_]*|NODE_PG_FORCE_NATIVE|NODE_OPTIONS|DATABASE_URL|ONAY_PG_*|ONAY_GPS_*) unset "$variable";; esac
  done < <(compgen -e)
  "$bin/initdb" --no-instructions --encoding=UTF8 --locale=C \
    --auth-local=peer --auth-host=scram-sha-256 --username="$uid_name" -D "$data" >"$scratch/initdb.log" 2>&1
  printf 'local postgres %s peer\nlocal onay_test %s peer\nlocal all all reject\n' "$uid_name" "$uid_name" >"$data/pg_hba.conf"
  isolated_data=$data
  isolated_bin=$bin
  isolated_server_pid=
  trap stop_isolated_server EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  # Keep the postmaster in the worker's process group throughout startup.
  "$bin/postgres" -D "$data" -c listen_addresses= -p 5432 -k "$socket" \
    -c unix_socket_permissions=0700 >"$scratch/postgres.log" 2>&1 &
  isolated_server_pid=$!
  printf '%s\n' "$isolated_server_pid" >"$scratch/server-pid"
  local ready=0
  for ((i=0; i<50; i++)); do
    kill -0 "$isolated_server_pid"
    if "$bin/pg_isready" -q -t 1 -h "$socket" -p 5432 -U "$uid_name" -d postgres; then
      ready=1
      break
    fi
    sleep 0.1
  done
  [[ "$ready" == 1 ]]
  [[ -S "$socket/.s.PGSQL.5432" ]]
  ONAY_PG_DEV_PASSWORD=$(openssl rand -hex 32)
  ONAY_PG_TEST_PASSWORD=$(openssl rand -hex 32)
  [[ "$ONAY_PG_DEV_PASSWORD" =~ ^[0-9a-f]{64}$ && "$ONAY_PG_TEST_PASSWORD" =~ ^[0-9a-f]{64}$ ]]
  export ONAY_PG_DEV_PASSWORD ONAY_PG_TEST_PASSWORD
  "$bin/psql" -X --no-password -v ON_ERROR_STOP=1 -h "$socket" -p 5432 -U "$uid_name" -d postgres \
    -f "$repo/deploy/onay/postgres-local/init.sql" >"$scratch/bootstrap.log" 2>&1
  unset ONAY_PG_DEV_PASSWORD ONAY_PG_TEST_PASSWORD
  printf 'local onay_test onay_test_user peer map=onay_gps\nlocal all all reject\n' >"$data/pg_hba.conf"
  printf 'onay_gps %s onay_test_user\n' "$uid_name" >"$data/pg_ident.conf"
  "$bin/pg_ctl" -D "$data" reload
  # Wait for the restricted rule to replace the bootstrap-only rules.
  local authenticated=0
  for ((i=0; i<25; i++)); do
    if "$bin/psql" -X --no-password -Atq -h "$socket" -p 5432 -U onay_test_user -d onay_test \
      -c 'SELECT 1' >"$scratch/peer.log" 2>&1; then
      authenticated=1
      break
    fi
    sleep 0.1
  done
  [[ "$authenticated" == 1 ]]

  IFS= read -r pid <"$data/postmaster.pid"
  [[ "$pid" == "$isolated_server_pid" && "$(readlink -f "/proc/$pid/cwd")" == "$data" ]]
  [[ "$(readlink -f "/proc/$pid/exe")" == "$bin/postgres" ]]
  [[ "$(cat "$data/PG_VERSION")" == 16 ]]
  identifier=$(LC_ALL=C "$bin/pg_controldata" "$data" | awk -F ': *' '/^Database system identifier:/ { print $2 }')
  [[ "$identifier" =~ ^[1-9][0-9]{0,19}$ ]]
  socket_id=$(stat -Lc '%d:%i' "$socket/.s.PGSQL.5432")
  printf '{"version":1,"scratch":"%s","pgdata":"%s","systemIdentifier":"%s","socketIdentity":"%s","pid":"%s","mountNamespace":"%s","networkNamespace":"%s"}\n' \
    "$scratch" "$data" "$identifier" "$socket_id" "$pid" "$(readlink /proc/self/ns/mnt)" "$(readlink /proc/self/ns/net)" \
    >"$socket/.onay-gps-admission.json"
  chmod 400 "$socket/.onay-gps-admission.json"
  export DATABASE_URL='postgresql:///onay_test?host=%2Fvar%2Frun%2Fpostgresql&port=5432&user=onay_test_user'
  printf '%s\n' "GPS disposable server: $("$bin/postgres" --version); private Unix socket; peer authentication"
  node "$repo/artifacts/api-server/test/run-gps-postgres.mjs"
}

if [[ ${1:-} == --isolated ]]; then
  [[ "$#" == 3 ]]
  run_isolated "$2" "$3"
  exit
fi

[[ "$#" == 0 && "$(id -u)" != 0 ]] || { printf '%s\n' 'Run without arguments as an unprivileged user; set ONAY_GPS_PGBIN.' >&2; exit 1; }
bin=$(realpath -e -- "${ONAY_GPS_PGBIN:?Set ONAY_GPS_PGBIN to a trusted PostgreSQL 16 bin directory}")
for utility in postgres initdb pg_ctl pg_controldata pg_isready psql; do
  [[ "$("$bin/$utility" --version)" == *"(PostgreSQL) 16."* ]]
done
[[ -d /run/postgresql && "$(realpath -e /var/run/postgresql)" == /run/postgresql &&
   -d "$repo/artifacts/api-server/node_modules" ]]
scratch=$(mktemp -d /tmp/onay-gps.XXXXXXXX)
worker=
cleanup() {
  local status=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [[ -n "$worker" ]]; then
    kill -TERM "$worker" 2>/dev/null || true
    wait "$worker" 2>/dev/null || true
  fi
  if [[ -f "$scratch/data/postmaster.pid" ]]; then
    if ! "$bin/pg_ctl" -D "$scratch/data" -w -t 15 -m fast stop >"$scratch/stop.log" 2>&1; then
      printf 'GPS cleanup could not confirm server stop; retained %s\n' "$scratch" >&2
      exit 1
    fi
  fi
  [[ ! -e "$scratch/data/postmaster.pid" ]] || exit 1
  if [[ -f "$scratch/server-pid" ]]; then
    local server_pid
    IFS= read -r server_pid <"$scratch/server-pid"
    if ! [[ "$server_pid" =~ ^[1-9][0-9]*$ ]] || kill -0 "$server_pid" 2>/dev/null; then
      printf 'GPS cleanup could not confirm the postmaster exited; retained %s\n' "$scratch" >&2
      exit 1
    fi
  fi
  rm -rf -- "$scratch"
  [[ ! -e "$scratch" ]] || exit 1
  printf '%s\n' 'GPS disposable server stopped and temporary directory removed.'
  exit "$status"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir -m 700 "$scratch/socket"
ln -s "$repo/artifacts/api-server/node_modules" "$scratch/node_modules"
readlink /proc/self/ns/net >"$scratch/parent-net"
readlink /proc/self/ns/mnt >"$scratch/parent-mnt"
script=$(realpath -e -- "${BASH_SOURCE[0]}")
timeout --kill-after=5s 150s unshare --user --map-root-user --net --mount --propagation private \
  bash -c '
    set -e
    ip link set lo up
    mount --bind "$2/socket" /run/postgresql
    exec unshare --user --map-user "$4" --map-group "$5" bash "$1" --isolated "$2" "$3"
  ' onay-gps "$script" "$scratch" "$bin" "$(id -u)" "$(id -g)" &
worker=$!
wait "$worker"
worker=
