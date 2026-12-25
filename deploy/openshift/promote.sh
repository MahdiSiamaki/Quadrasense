#!/bin/sh
#
# Copies this commit's four images from the first site's Nexus to the production one, byte for byte, and prints the
# digests the production environments name. Run by the promote job of gitlab-ci.yml, by hand.
#
# Only a tag that says prd is kept at MCI: every other one is deleted from time to time. So each image gets two - `prd`,
# which moves, and `prd-<commit>`, which does not - at both sites, because the recovery cluster pulls from the first.

set -eu

: "${REGISTRY_TEST:?}" "${REGISTRY_PRODUCTION:?}" "${IMAGE_PREFIX:?}" "${CI_COMMIT_SHORT_SHA:?}"
commit="$CI_COMMIT_SHORT_SHA"
out=production-images.yaml
echo "# Quadrasense $commit, for the images of the production environments' kustomization.yaml" > "$out"

for component in api worker migrator web; do
  path="$IMAGE_PREFIX/$component"
  digest="$(regctl image digest "$REGISTRY_TEST/$path:$commit")"

  for registry in "$REGISTRY_TEST" "$REGISTRY_PRODUCTION"; do
    for tag in "prd-$commit" prd; do
      regctl image copy "$REGISTRY_TEST/$path@$digest" "$registry/$path:$tag"
    done
    # Asked again of the registry itself: what it holds is what was approved.
    [ "$(regctl image digest "$registry/$path:prd-$commit")" = "$digest" ] \
      || { echo "$registry holds something else under $path:prd-$commit" >&2; exit 1; }
  done

  echo "  - { name: quadrasense/$component, newName: <registry>/$path, digest: $digest }" >> "$out"
done

cat "$out"
