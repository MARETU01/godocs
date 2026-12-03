#!/usr/bin/env bash
set -euo pipefail
: "${VERSION:?VERSION is required}"
: "${REPOSITORY:?REPOSITORY is required}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
python="${PYTHON:-python3}"
"$python" scripts/release.py validate "$VERSION"
repository="${REPOSITORY,,}"
if [[ ! $repository =~ ^[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._-]*$ ]]; then
    echo "Expected Docker Hub namespace/repository without a registry or tag" >&2
    exit 1
fi
printf 'image=docker.io/%s:%s\n' "$repository" "$VERSION" >> "$GITHUB_OUTPUT"

# Version tags are immutable; aliases point to their verified manifest.
commit=$(git rev-parse HEAD)
printf 'sha_image=docker.io/%s:sha-%s\n' "$repository" "$commit" >> "$GITHUB_OUTPUT"
latest_image=
if [[ $VERSION != *-* ]]; then
    # Compare numeric versions, not dates or lexical order. Include VERSION
    # for the first release. The publish job checks out all remote tags.
    stable_pattern='^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
    highest=$(printf '%s\n' "$(git tag --list)" "$VERSION" \
        | LC_ALL=C grep -E "$stable_pattern" | awk 'length($0) <= 128' \
        | LC_ALL=C sort -V | tail -n 1)
    if [[ $VERSION == "$highest" ]]; then
        latest_image="docker.io/$repository:latest"
    fi
fi
printf 'latest_image=%s\n' "$latest_image" >> "$GITHUB_OUTPUT"
