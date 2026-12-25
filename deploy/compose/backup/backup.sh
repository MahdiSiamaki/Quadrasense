#!/usr/bin/env bash
#
# Backups of the operational PostgreSQL (ADR-029): scheduled, verified, checksummed, kept N, and
# recorded in ops.backup_run, which the API reads to raise the overdue and failure alerts.
#
#   backup.sh run    every day at SQM_BACKUP_AT (UTC), and once at start when the last good backup is
#                    more than a day old - the compose service
#   backup.sh once   one backup, then exit - an OpenShift CronJob
#   backup.sh open <name> < file > dump
#                    the plain dump inside a backup of that name - restore.sh and archive.sh
#
# Runs in the postgres image, which carries pg_dump and pg_restore of the server's own version, as the
# sqm_backup role (pg_read_all_data): it can read every row and change nothing but its own record.
#
# Encrypted when there is a SQM_BACKUP_KEY (openssl rand -base64 32), before it reaches the disk: a dump
# holds every account and the whole audit trail (ISMS service audit, rows F3 and H1). Without the key no
# such backup can ever be read again, so it is kept somewhere the backups are not.
#
# What is NOT here: the authenticator key. It lives in the server's .env, apart from the database and
# so apart from these files - a stolen backup must not carry the key that opens authenticator secrets
# or forges audit seals. Keep a copy of that file elsewhere (docs/operations/deployment/README.md).

set -euo pipefail

# gpg with a passphrase: AES-256, and a changed byte is noticed. It reads the key from a descriptor of
# its own, so the key is in no process list, and keeps its files in /tmp, which is memory. It also starts
# an agent that would outlive it, one for each backup: that goes when the call ends.
gpg_with_key() (
  [ -n "${SQM_BACKUP_KEY:-}" ] || { echo "backup: SQM_BACKUP_KEY is not set, and this backup is encrypted" >&2; exit 1; }
  GNUPGHOME="$(mktemp -d)"
  export GNUPGHOME
  trap 'gpgconf --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$GNUPGHOME"' EXIT
  gpg --batch --quiet --no-tty --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$SQM_BACKUP_KEY"
)

open_backup() {
  case "$1" in
    *.gpg) gpg_with_key --decrypt ;;
    *) cat ;;
  esac
}

if [ "${1:-run}" = open ]; then
  open_backup "${2:?name the backup}"
  exit
fi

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

# On a cluster a pod's network rules arrive a moment after the pod, and the first connection is refused: seen on
# a small Kubernetes, 2026-12-25, where every nightly backup would have failed. Two minutes at most; then the first
# statement says what is wrong.
wait_for_server() {
  for _ in $(seq 60); do
    pg_isready -q -t 2 && return
    sleep 2
  done
  log "the server has not answered for two minutes"
}

# What goes to the disk: encrypted, or as it is where nobody has made a key.
seal() {
  if [ -n "${SQM_BACKUP_KEY:-}" ]; then
    gpg_with_key --symmetric --cipher-algo AES256 --compress-algo none
  else
    cat
  fi
}

[ -n "${SQM_BACKUP_KEY:-}" ] || log "not encrypted: SQM_BACKUP_KEY is not set"

# One backup: dump, verify by reading every block back, checksum, keep N. Returns non-zero on failure,
# after recording it.
backup_once() {
  local stamp file id size sha errors
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  file="$dir/sqm-$stamp.dump"
  [ -z "${SQM_BACKUP_KEY:-}" ] || file="$file.gpg"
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
  if pg_dump --format=custom --compress=6 2>"$errors" | seal 2>>"$errors" > "$file.partial" \
     && open_backup "$file" < "$file.partial" 2>>"$errors" | pg_restore --file=/dev/null 2>>"$errors"; then
    mv "$file.partial" "$file"
    sha="$(sha256sum "$file" | cut -d' ' -f1)"
    printf '%s  %s\n' "$sha" "$(basename "$file")" > "$file.sha256"
    size="$(stat -c %s "$file")"

    sqlv "UPDATE ops.backup_run SET status = 'ok', finished_at = now(), file = :'file',
                 size_bytes = :size, sha256 = :'sha' WHERE id = :id" \
      -v id="$id" -v file="$(basename "$file")" -v size="$size" -v sha="$sha"
    log "ok $id: $(basename "$file"), $size bytes, sha256 $sha"

    # Keep the newest N, by the time in their names; a checksum file goes with its dump.
    find "$dir" -maxdepth 1 \( -name 'sqm-*.dump' -o -name 'sqm-*.dump.gpg' \) | sort -r | tail -n +"$((keep + 1))" | while read -r old; do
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
    wait_for_server
    backup_once
    ;;

  run)
    log "every day at $at UTC into $dir, the newest $keep kept"
    wait_for_server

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
    echo "usage: backup.sh run|once|open <name>" >&2
    exit 2
    ;;
esac
