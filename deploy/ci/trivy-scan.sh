#!/bin/sh
#
# Scans one image of this commit for known vulnerabilities before it is deployed: MCI red line
# FR-NSM-204/00 1-1 row 5 (the latest patches, and images scanned), ADR-031.
#
#   sh deploy/ci/trivy-scan.sh <api|worker|migrator|web>
#
# Runs in the regctl image the pipeline already pulls through Nexus. Trivy itself is taken out of its own
# image, through Nexus, as a file (TRIVY_IMAGE), and reads its vulnerability database through Nexus too
# (TRIVY_DB_REPOSITORY) - nothing is fetched from outside, as the department's runner rules require.
# Run as the job's image instead, a Trivy that Nexus could not serve failed the job before this script
# started: a runner failure, which no exit code can allow, and the release stopped (pipeline 527,
# 2026-11-29).
#
# Exit codes, which the pipeline reads:
#   0  scanned; no critical vulnerability that has a fix
#   1  scanned; a critical vulnerability with a fix: the release stops before deploy
#   3  NOT scanned: Trivy or its vulnerability database could not be read through Nexus. The job says
#      so and is allowed to fail - shown amber, never green - so a scanner the department has not
#      mirrored yet does not stop every release; it never reads as a pass.
#   4  the scanner itself failed (the image under scan could not be read, say): the release stops
#
# Every severity is reported (the job's log and its artifact); only critical vulnerabilities that a
# newer package fixes stop a release, because one with no fix yet cannot be patched by rebuilding.

set -u

component="${1:?usage: trivy-scan.sh <api|worker|migrator|web>}"
: "${REGISTRY_PULL:?}" "${IMAGE_PREFIX:?}" "${CI_COMMIT_SHORT_SHA:?}" "${TRIVY_DB_REPOSITORY:?}"

image="$REGISTRY_PULL/$IMAGE_PREFIX/$component:$CI_COMMIT_SHORT_SHA"
report="trivy-$component.txt"

not_scanned() {
  {
    echo
    echo "NOT SCANNED: $1."
    echo "$image was built but not checked for vulnerabilities. The department's Nexus has to serve Trivy"
    echo "and its database (docs/operations/deployment/05-department-ci-cd.md, request 9) before this job"
    echo "can pass."
  } >&2
  exit 3
}

if ! command -v trivy >/dev/null 2>&1; then
  : "${TRIVY_IMAGE:?}"
  echo "== Trivy, from $TRIVY_IMAGE"
  printf '%s' "${TRIVY_PASSWORD:-}" \
    | regctl registry login "${TRIVY_IMAGE%%/*}" -u "${TRIVY_USERNAME:-}" --pass-stdin >/dev/null 2>&1 || true
  if ! regctl image get-file "$TRIVY_IMAGE" /usr/local/bin/trivy ./trivy || [ ! -s ./trivy ]; then
    not_scanned "Trivy could not be read from $TRIVY_IMAGE"
  fi
  chmod +x ./trivy
  PATH="$PWD:$PATH"
fi

echo "== the vulnerability database, from $TRIVY_DB_REPOSITORY"
if ! trivy image --download-db-only --skip-java-db-update; then
  not_scanned "Trivy's vulnerability database could not be read from $TRIVY_DB_REPOSITORY"
fi

echo "== every known vulnerability in $image"
if ! trivy image --skip-db-update --skip-java-db-update --scanners vuln --format table --output "$report" "$image"; then
  cat "$report" 2>/dev/null
  echo "the scan of $image failed: see above" >&2
  exit 4
fi
cat "$report"

echo "== critical vulnerabilities with a fix: these stop the release"
trivy image --skip-db-update --skip-java-db-update --scanners vuln --severity CRITICAL --ignore-unfixed \
  --exit-code 1 --format table "$image"
