#!/usr/bin/env bash
set -euo pipefail
: "${VERSION:?VERSION is required}"
: "${REPOSITORY:?REPOSITORY is required}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
python="${PYTHON:-python3}"
"$python" scripts/release.py validate "$VERSION"
repository="${REPOSITORY,,}"
if [[ ! $repository =~ ^[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._-]*$ ]]; then
    echo "Expected GitHub repository owner/name" >&2
    exit 1
fi
printf 'image=ghcr.io/%s:%s\n' "$repository" "$VERSION" >> "$GITHUB_OUTPUT"
