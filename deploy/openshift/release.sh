#!/usr/bin/env bash
#
# Puts one commit's manifests into an environment of the deployment repository (README.md, "A release"):
#
#   deploy/openshift/release.sh <commit> <folder of the environment>
#
# as  deploy/openshift/release.sh 0123456789ab ../quadrasense-deploy/uat
#
# The folder's own kustomization.yaml - addresses, sizes, sealed off from this public repository - is left alone but
# for the images' tags, and for the path of the manifests in a fresh copy of the example. Its release/ is replaced whole, from git and not from the working tree, so what is deployed
# is what was committed. Nothing is deployed here: commit the result there and let somebody else merge it.

set -euo pipefail

commit="$(git rev-parse --verify --short=12 "${1:?usage: release.sh <commit> <environment folder>}^{commit}")"
site="$(cd "${2:?usage: release.sh <commit> <environment folder>}" && pwd)"
cd "$(git rev-parse --show-toplevel)"

[ -f "$site/kustomization.yaml" ] || { echo "no kustomization.yaml in $site: copy site.example's and fill it in first" >&2; exit 1; }

rm -rf "$site/release"
mkdir "$site/release"
git archive "$commit" deploy/openshift/base deploy/openshift/components deploy/openshift/overlays \
    deploy/compose/clickhouse deploy/compose/web deploy/compose/backup db/operational/grants \
  | tar -x -C "$site/release"
echo "$commit" > "$site/release/COMMIT"

# The example points at its neighbour in this repository; an environment points into its own release/.
sed -i -E 's#^( *- )\.\./(overlays|components)/#\1release/deploy/openshift/\2/#' "$site/kustomization.yaml"
# dev and uat follow the commit; an environment that names digests gets them from the promote job's output.
sed -i -E "s/(newTag: *)[0-9a-f]{7,40}/\1$commit/" "$site/kustomization.yaml"

# The one check that needs no cluster: it renders, and nothing invented is left in it.
rendered="$("$(command -v kubectl || command -v oc)" kustomize "$site")"
if grep -nE 'example\.internal|192\.0\.2\.|:unset' <<<"$rendered"; then
  echo "the lines above still hold a placeholder" >&2
  exit 1
fi
# An object in no namespace, or in another one: the folder's namespace: is missing or wrong.
if [ "$(grep -c '^kind:' <<<"$rendered")" != "$(grep -c "^  namespace: $(sed -n 's/^namespace: *//p' "$site/kustomization.yaml")\$" <<<"$rendered")" ]; then
  echo "not every object is in the namespace of $site/kustomization.yaml" >&2
  exit 1
fi
echo "$commit is in $site: $(grep -c '^kind:' <<<"$rendered") objects. Commit it there and open a merge request."
