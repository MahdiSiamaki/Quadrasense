#!/usr/bin/env bash
# Host job. Never supply a database endpoint to the rehearsal.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
root="${SQM_ARCHIVE_ROOT:?set the approved archive mount}"
[[ "$root" = /* && "$root" != / && -d "$root/incoming" && -f "$root/.approved" ]]
mountpoint -q "$root"
exec 9>"$root/.lock"
flock -n 9
stack() { docker compose -f compose.yaml -f archive.yaml "$@"; }
image() { docker inspect --format '{{.Image}}' "$(stack ps -q "$1")"; }
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
quarter="$(date -u +%Y)-Q$(( (10#$(date -u +%m)-1)/3+1 ))"

archive() {
  local dump stage
  dump="$(stack exec -T backup bash -ec 'cd /var/lib/postgresql/data
    latest=$(find . -maxdepth 1 -name "sqm-*.dump*.sha256" -mmin -1500 | sort | tail -1)
    test -n "$latest"
    sha256sum --status -c "$latest"
    basename "$latest" .sha256')"
  [[ "$dump" =~ ^sqm-[0-9]{8}T[0-9]{6}Z\.dump(\.gpg)?$ ]]
  stage="$root/.partial-$stamp"
  mkdir "$stage"
  stack cp "backup:/var/lib/postgresql/data/$dump" "$stage/$dump"
  stack cp "backup:/var/lib/postgresql/data/$dump.sha256" "$stage/$dump.sha256"
  (cd "$stage" && sha256sum --status -c "$dump.sha256")
  stack exec -T clickhouse clickhouse-client --query "BACKUP DATABASE sqm TO Disk('archive', '$stamp')"
  mv "$root/incoming/$stamp" "$stage/analytics"
  # Copy only the originals mount. An unchanged original shares its prior read-only copy.
  local source
  source="$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/quadrasense/uploads"}}{{.Source}}{{end}}{{end}}' "$(stack ps -q api)")"
  [[ -n "$source" && "$source" != / && -d "$source" ]]
  local -a link=()
  if [[ -d "$root/latest/originals" ]]; then link=(--link-dest="$(realpath "$root/latest/originals")"); fi
  rsync -rt --checksum --safe-links "${link[@]}" "$source/" "$stage/originals/"
  (cd "$stage" && find analytics originals -type f -print0 | sort -z | xargs -0 -r sha256sum > files.sha256
   test -s files.sha256 && sha256sum --status -c files.sha256)
  mv "$stage" "$root/$stamp"
  ln -s "$stamp" "$root/.latest-$stamp"
  mv -Tf "$root/.latest-$stamp" "$root/latest"
  echo "Verified archive $stamp"
}

drill() (
  local snapshot pg ch dump
  snapshot="$(realpath "$root/latest")"
  [[ "$snapshot" == "$root/"* && -d "$snapshot/analytics" ]]
  (cd "$snapshot" && sha256sum --status -c sqm-*.dump*.sha256 && sha256sum --status -c files.sha256)
  pg="$(image postgres)"
  ch="$(image clickhouse)"
  dump="$(basename "$snapshot"/sqm-*.dump*.sha256 .sha256)"
  # No host ports, data volumes, production credentials or network. Only a read-only snapshot. The backup
  # container opens an encrypted dump: it has the key, and the rehearsal never does.
  stack exec -T backup bash /backup-scripts/backup.sh open "$dump" < "$snapshot/$dump" | docker run -i --rm --network none --user postgres --entrypoint bash "$pg" -euc '
    d=$(mktemp -d)
    initdb -D "$d" -A trust >/dev/null
    pg_ctl -D "$d" -o "-h \"\" -k /tmp" -w start >/dev/null
    pg_restore -h /tmp -d postgres --exit-on-error --no-owner --no-acl
    psql -h /tmp -d postgres -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM ops.backup_run" >/dev/null
    pg_ctl -D "$d" -w stop >/dev/null'
  local uid
  uid="$(docker inspect --format '{{.Config.User}}' "$(stack ps -q clickhouse)")"
  id="$(docker run --rm -d --network none --user "${uid:?missing ClickHouse runtime user}" \
      -e CLICKHOUSE_SKIP_USER_SETUP=1 -v "$snapshot/analytics:/var/lib/quadrasense-archive/data:ro" \
      -v "$PWD/backup/archive.xml:/etc/clickhouse-server/config.d/archive.xml:ro" "$ch")"
  trap 'docker stop "$id" >/dev/null' EXIT
  for _ in {1..60}; do
    if docker exec "$id" clickhouse-client --query "SELECT 1" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  docker exec "$id" clickhouse-client --query "RESTORE DATABASE sqm FROM Disk('archive', 'data')"
  docker exec "$id" clickhouse-client --query "SELECT count() FROM sqm.binding_event" >/dev/null
  printf '%s\n' "$(basename "$snapshot")" > "$root/rehearsed-$quarter"
  echo "Restored isolated copies for $quarter"
)

case "${1:-daily}" in
  daily) archive; if [[ ! -s "$root/rehearsed-$quarter" ]]; then drill; fi ;;
  drill) drill ;;
  *) exit 2 ;;
esac
