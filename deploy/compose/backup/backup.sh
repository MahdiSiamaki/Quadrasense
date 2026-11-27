#!/usr/bin/env bash
#
# Backups of the operational PostgreSQL (ADR-029): scheduled, verified, checksummed, kept N, and
# recorded in ops.backup_run, which the API reads to raise the overdue and failure alerts.
#
#   backup.sh run    every day at SQM_BACKUP_AT (UTC), and once at start when the last good backup is
#                    more than a day old - the compose service
#   backup.sh once   one backup, then exit - an OpenShift CronJob
#
# Runs in the postgres image, which carries pg_dump and pg_restore of the server's own version, as the
# sqm_backup role (pg_read_all_data): it can read every row and change nothing but its own record.
#
# What is NOT here: the authenticator key. It lives in the server's .env, apart from the database and
# so apart from these files - a stolen backup must not carry the key that opens authenticator secrets
# or forges audit seals. Keep a copy of that file elsewhere (docs/operations/deployment/README.md).

set -euo pipefail

dir="${SQM_BACKUP_DIR:-/var/lib/postgresql/data}"
keep="${SQM_BACKUP_KEEP:-7}"
at="${SQM_BACKUP_AT:-23:00}"

log() { printf '%s backup: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

sql() { psql -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

# A statement with psql variables in it (-v name=value, used as :'name'). Through stdin, because psql
# substitutes variables in what it reads and never in a -c string.
sqlv() { local statement="$1"; shift; printf '%s\n' "$statement" | sql "$@"; }

if [ -z "${PGPASSWORD:-}" ]; then
  # No restart loop and no silence: the job stays up, says why, and the overdue alert fires in a day.
  log "off: SQM_PG_BACKUP_PASSWORD is not set in .env, so the sqm_backup role cannot connect"
  exec sleep infinity
fi

# One backup: dump, verify by reading every block back, checksum, keep N. Returns non-zero on failure,
# after recording it.
backup_once() {
  local stamp file id size sha errors
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  file="$dir/sqm-$stamp.dump"
  errors="$(mktemp)"

  # A run the job never finished - killed with its container, a restart mid-dump - would read as
  # running for ever. Six hours is far beyond any dump of this database.
  sql -c "UPDATE ops.backup_run SET status = 'failed', finished_at = now(),
                 error = 'interrupted: the backup job stopped before this backup finished'
          WHERE status = 'running' AND started_at < now() - interval '6 hours'" >/dev/null

  id="$(sql -c "INSERT INTO ops.backup_run (status) VALUES ('running') RETURNING id")"
  log "started $id -> $(basename "$file")"

  # Custom format: compressed, and what pg_restore reads selectively. Written beside its final name
  # and renamed only once verified, so a file without .partial is a backup that was read back.
  if pg_dump --format=custom --compress=6 --file="$file.partial" 2>"$errors" \
     && pg_restore --list "$file.partial" >/dev/null 2>>"$errors" \
     && pg_restore --file=/dev/null "$file.partial" 2>>"$errors"; then
    mv "$file.partial" "$file"
    sha="$(sha256sum "$file" | cut -d' ' -f1)"
    printf '%s  %s\n' "$sha" "$(basename "$file")" > "$file.sha256"
    size="$(stat -c %s "$file")"

    sqlv "UPDATE ops.backup_run SET status = 'ok', finished_at = now(), file = :'file',
                 size_bytes = :size, sha256 = :'sha' WHERE id = :id" \
      -v id="$id" -v file="$(basename "$file")" -v size="$size" -v sha="$sha"
    log "ok $id: $(basename "$file"), $size bytes, sha256 $sha"

    # Keep the newest N; a checksum file goes with its dump.
    ls -1t "$dir"/sqm-*.dump 2>/dev/null | tail -n +"$((keep + 1))" | while read -r old; do
      rm -f "$old" "$old.sha256"
      log "removed $(basename "$old"), past the newest $keep"
    done
    rm -f "$errors"
    return 0
  fi

  rm -f "$file.partial"
  local why
  why="$(tail -n 3 "$errors" | tr '\n' ' ' | cut -c1-500)"
  rm -f "$errors"
  sqlv "UPDATE ops.backup_run SET status = 'failed', finished_at = now(), error = :'why' WHERE id = :id" \
    -v id="$id" -v why="${why:-pg_dump or pg_restore failed}" || true
  log "FAILED $id: ${why:-pg_dump or pg_restore failed}"
  return 1
}

# Seconds until the next SQM_BACKUP_AT, today or tomorrow, in UTC.
seconds_until_next() {
  local now next
  now="$(date -u +%s)"
  next="$(date -u -d "today $at" +%s)"
  [ "$next" -gt "$now" ] || next="$(date -u -d "tomorrow $at" +%s)"
  echo $((next - now))
}

case "${1:-run}" in
  once)
    backup_once
    ;;

  run)
    log "every day at $at UTC into $dir, the newest $keep kept"

    # A fresh deployment, or one whose job was down, gets a backup now rather than tonight.
    hours="$(sql -c "SELECT COALESCE(EXTRACT(epoch FROM now() - max(finished_at)) / 3600, 1e9)::int
                     FROM ops.backup_run WHERE status = 'ok'" || echo 1000000000)"
    if [ "${hours:-1000000000}" -ge 24 ]; then
      backup_once || true
    fi

    while true; do
      wait_for="$(seconds_until_next)"
      log "next at $at UTC, in $((wait_for / 60)) minutes"
      sleep "$wait_for"
      backup_once || true
    done
    ;;

  *)
    echo "usage: backup.sh run|once" >&2
    exit 2
    ;;
esac
