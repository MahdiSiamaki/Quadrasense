#!/usr/bin/env bash
#
# Restores the operational PostgreSQL from one of the backup job's files (ADR-029). It replaces the
# whole database, so it runs only with an administrator's authorisation, made with their current
# authenticator code:
#
#   1. docker compose stop api worker backup
#   2. docker compose run --rm migrate dotnet Sqm.Migrator.dll --authorise-restore \
#          --username <administrator> --file <sqm-...dump[.gpg]>
#      (asks for that person's authenticator code; prints a token that works once, for ten minutes)
#   3. docker compose --profile restore run --rm restore <sqm-...dump[.gpg]>
#      (asks for the token)
#   4. docker compose up -d        (migrations newer than the backup run, then the application starts)
#
# The backup is restored into a database of its own first, and only a complete restore takes the
# database's name; the one it replaces is kept beside it under another name until someone drops it.
# Restoring over the live database instead would leave behind every table a later migration added,
# and the next migration run would then fail creating them again.
#
# Runs as the database owner, which a restore needs and the daily backup job does not have.

set -euo pipefail

dir="${SQM_BACKUP_DIR:-/var/lib/postgresql/data}"
db="${PGDATABASE:-sqm}"
name="${1:-}"

fail() { echo "restore: $*" >&2; exit 1; }
sql() { psql -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

# A statement with psql variables in it (-v name=value, used as :'name' and :"name"). Through stdin,
# because psql substitutes variables in what it reads and never in a -c string.
sqlv() { local statement="$1"; shift; printf '%s\n' "$statement" | sql "$@"; }

[ -n "$name" ] || fail "name the backup to restore: one of $(cd "$dir" && find . -maxdepth 1 \( -name 'sqm-*.dump' -o -name 'sqm-*.dump.gpg' \) -printf '%f\n' | sort -r | head -5 | tr '\n' ' ')"
name="$(basename "$name")"
file="$dir/$name"

[ -f "$file" ] || fail "no backup called $name in the backup volume"
[ -f "$file.sha256" ] || fail "$name has no checksum file: it was not finished by the backup job"
(cd "$dir" && sha256sum --check --status "$name.sha256") || fail "$name does not match its checksum: refusing a damaged file"
sha="$(cut -d' ' -f1 "$file.sha256")"
if [ "${name%.gpg}" != "$name" ] && [ -z "${SQM_BACKUP_KEY:-}" ]; then fail "$name is encrypted, and SQM_BACKUP_KEY is not set"; fi

token="${SQM_RESTORE_TOKEN:-}"
if [ -z "$token" ]; then
  read -r -s -p "Restore token from --authorise-restore: " token
  echo
fi
[ -n "$token" ] || fail "no token"

# Nothing may be using the database while it is replaced.
connections() {
  sqlv "SELECT count(*) FROM pg_stat_activity WHERE datname = :'db' AND pid <> pg_backend_pid()" -d postgres -v db="$db"
}
busy="$(connections)"
[ "$busy" = 0 ] || fail "$busy connection(s) to $db are open: docker compose stop api worker backup, then run this again"

# Taken once, for this file, while it lasts: the authorisation the migrator wrote after checking the code.
by="$(sqlv "UPDATE ops.restore_authorisation SET used_at = now()
           WHERE token_sha256 = sha256(convert_to(:'token', 'UTF8')) AND file = :'file'
             AND used_at IS NULL AND expires_at > now()
           RETURNING authorised_by" -d "$db" -v token="$token" -v file="$name")"
[ -n "$by" ] || fail "that token is not valid for $name: it is wrong, used, expired, or made for another file"

stamp="$(date -u +%Y%m%d%H%M%S)"
staging="${db}_restoring_$stamp"
kept="${db}_before_restore_$stamp"

echo "restoring $name (sha256 $sha), authorised by $by, into $staging"
sqlv 'CREATE DATABASE :"name" TEMPLATE template0' -d postgres -v name="$staging"

# One transaction into the new database: complete, or dropped and the live one untouched.
if ! bash "$(dirname "$0")/backup.sh" open "$name" < "$file" \
     | pg_restore --exit-on-error --single-transaction --no-owner --dbname="$staging"; then
  sqlv 'DROP DATABASE :"name"' -d postgres -v name="$staging" || true
  fail "the backup could not be restored; $db is as it was"
fi

# A backup holds its own record as it stood when the dump ran: 'running'. Left so, the backup job
# would mark it interrupted, and the administrators would be told a good backup failed.
sqlv "UPDATE ops.backup_run SET status = 'ok', finished_at = started_at, file = :'file', sha256 = :'sha'
      WHERE id = (SELECT max(id) FROM ops.backup_run WHERE status = 'running')" \
  -d "$staging" -v file="$name" -v sha="$sha" >/dev/null

# The restored database's own trail says it was restored, by whose authority, from what.
sqlv "INSERT INTO audit.event (actor_name, action, category, outcome, detail)
      VALUES (:'by', 'system.backup.restore', 'system', 'success',
              jsonb_build_object('file', :'file', 'sha256', :'sha', 'replaced', :'kept'))" \
  -d "$staging" -v by="$by" -v file="$name" -v sha="$sha" -v kept="$kept"

busy="$(connections)"
[ "$busy" = 0 ] || fail "something connected to $db during the restore; $staging holds the restored copy, $db is untouched"

sqlv 'ALTER DATABASE :"live" RENAME TO :"kept"' -d postgres -v live="$db" -v kept="$kept"
if ! sqlv 'ALTER DATABASE :"staging" RENAME TO :"live"' -d postgres -v staging="$staging" -v live="$db"; then
  sqlv 'ALTER DATABASE :"kept" RENAME TO :"live"' -d postgres -v live="$db" -v kept="$kept"
  fail "the restored copy could not take the name $db; $db is back as it was, the copy is $staging"
fi

echo "restored. Start the application again."
echo "The database as it was is kept as $kept. Once satisfied, in PostgreSQL's container:"
echo "  psql -U sqm -d postgres -c 'DROP DATABASE $kept'"
