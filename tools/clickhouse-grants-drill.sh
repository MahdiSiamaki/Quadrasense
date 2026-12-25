#!/usr/bin/env bash
#
# Proves the deployed ClickHouse users' grants (deploy/compose/clickhouse/users.xml, ADR-031) on a
# throwaway ClickHouse started from that very file - never on the laptop's own server, never on the VM:
#
#   1. starts clickhouse-server (the deployment's version) with the deployed users file, on port 18125
#   2. builds the whole schema with the real migrator, as sqm_migrator
#   3. runs ClickHouseGrantsTests: every statement kind the worker and the API issue, as their users;
#      the refusals each must get; and every API endpoint answering as sqm_app
#   4. removes the server
#
#   bash tools/clickhouse-grants-drill.sh
#
# Needs Docker, the .NET SDK and the laptop's PostgreSQL (the endpoint sweep signs in a test account).

set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
name="sqm-grants-drill"
port=18125
image="${CLICKHOUSE_IMAGE:-clickhouse/clickhouse-server:25.8.33.6}"
password="drill-$(date +%s)"

# -v: the image declares a volume for its data, and each run would leave one behind.
cleanup() { docker rm -f -v "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
cleanup

echo "== a throwaway ClickHouse with the deployed users ($image, port $port)"
MSYS_NO_PATHCONV=1 docker run -d --name "$name" -p "$port:8123" \
  -e CLICKHOUSE_SKIP_USER_SETUP=1 \
  -e SQM_CH_MIGRATOR_PASSWORD="$password" -e SQM_CH_INGEST_PASSWORD="$password" -e SQM_CH_APP_PASSWORD="$password" \
  -v "$root/deploy/compose/clickhouse/users.xml:/etc/clickhouse-server/users.d/sqm-users.xml:ro" \
  "$image" >/dev/null

for _ in $(seq 60); do
  if docker exec "$name" clickhouse-client --query "SELECT 1" >/dev/null 2>&1; then break; fi
  sleep 1
done

echo "== the schema, built by the migrator as sqm_migrator"
docker exec "$name" clickhouse-client --query "CREATE DATABASE IF NOT EXISTS sqm" >/dev/null
SQM_CLICKHOUSE_CONNECTION="Host=localhost;Port=$port;Database=sqm;Username=sqm_migrator;Password=$password" \
  dotnet run --project "$root/backend/src/Sqm.Migrator" -- --target clickhouse --dir "$root/db/analytics/migrations" | tail -3

echo "== repeating migrations leaves one seed receipt and no extra vendor rows"
before="$(docker exec "$name" clickhouse-client --query "SELECT count() FROM sqm.tac_vendor_map")"
SQM_CLICKHOUSE_CONNECTION="Host=localhost;Port=$port;Database=sqm;Username=sqm_migrator;Password=$password" \
  dotnet run --project "$root/backend/src/Sqm.Migrator" -- --target clickhouse --dir "$root/db/analytics/migrations" | tail -3
test "$before" -gt 0
test "$before" = "$(docker exec "$name" clickhouse-client --query "SELECT count() FROM sqm.tac_vendor_map")"
test 1 = "$(docker exec "$name" clickhouse-client --query "SELECT count() FROM sqm.schema_migration WHERE version='seed-002'")"

echo "== every statement kind as its user, the refusals, and populated routes as sqm_app"
SQM_TEST_CLICKHOUSE_GRANTS="http://localhost:$port" SQM_TEST_CLICKHOUSE_GRANTS_PASSWORD="$password" \
  dotnet test "$root/backend/tests/Sqm.Integration.Tests" --filter "FullyQualifiedName~ClickHouseGrantsTests" \
  --logger "console;verbosity=normal" 2>&1 | grep -E "Passed |Failed |Skipped |Total tests|Passed!|Failed!|error"
