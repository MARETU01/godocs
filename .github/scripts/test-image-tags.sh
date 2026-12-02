#!/usr/bin/env bash
set -euo pipefail
export GITHUB_OUTPUT
GITHUB_OUTPUT=$(mktemp)
trap 'rm -f "$GITHUB_OUTPUT"' EXIT
for version in v0.0.0 v10.2.3 v2.0.0-rc.1 v1.2.3-a.0; do
    printf '' > "$GITHUB_OUTPUT"
    VERSION="$version" REPOSITORY=MARETU01/GoDocs bash .github/scripts/image-tags.sh
    grep -Fx "image=ghcr.io/maretu01/godocs:$version" "$GITHUB_OUTPUT"
done
for version in 1.0.0 v01.0.0 v1.01.0 v1.0.01 v1.2 v1.2.3+build v1.2.3-rc.01 v1.2.3- v1.2.3-rc..a; do
    if VERSION="$version" REPOSITORY=MARETU01/GoDocs bash .github/scripts/image-tags.sh >/dev/null 2>&1; then
        echo "Accepted invalid tag $version" >&2
        exit 1
    fi
done
if VERSION=v1.2.3 REPOSITORY='invalid repository' bash .github/scripts/image-tags.sh >/dev/null 2>&1; then
    exit 1
fi
