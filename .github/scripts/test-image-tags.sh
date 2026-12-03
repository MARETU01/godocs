#!/usr/bin/env bash
set -euo pipefail
export GITHUB_OUTPUT
GITHUB_OUTPUT=$(mktemp)
trap 'rm -f "$GITHUB_OUTPUT"' EXIT
for version in v0.0.0 v10.2.3 v2.0.0-rc.1 v1.2.3-a.0; do
    printf '' > "$GITHUB_OUTPUT"
    VERSION="$version" REPOSITORY=MARETU01/GoDocs bash .github/scripts/image-tags.sh
    grep -Fx "image=docker.io/maretu01/godocs:$version" "$GITHUB_OUTPUT"
done
printf '' > "$GITHUB_OUTPUT"
VERSION=v1.2.3 REPOSITORY=example-team/documents bash .github/scripts/image-tags.sh
grep -Fx 'image=docker.io/example-team/documents:v1.2.3' "$GITHUB_OUTPUT"
for version in 1.0.0 v01.0.0 v1.01.0 v1.0.01 v1.2 v1.2.3+build v1.2.3-rc.01 v1.2.3- v1.2.3-rc..a; do
    if VERSION="$version" REPOSITORY=MARETU01/GoDocs bash .github/scripts/image-tags.sh >/dev/null 2>&1; then
        echo "Accepted invalid tag $version" >&2
        exit 1
    fi
done
for repository in 'invalid repository' 'docker.io/maretu01/godocs' 'ghcr.io/maretu01/godocs' 'maretu01/godocs:latest' '/godocs'; do
    if VERSION=v1.2.3 REPOSITORY="$repository" bash .github/scripts/image-tags.sh >/dev/null 2>&1; then
        echo "Accepted invalid Docker Hub repository $repository" >&2
        exit 1
    fi
done

# Use an isolated repository so local or CI tags cannot affect these cases.
fixture=$(mktemp -d)
trap 'rm -f "$GITHUB_OUTPUT"; rm -rf "$fixture"' EXIT
mkdir -p "$fixture/.github/scripts" "$fixture/scripts"
cp .github/scripts/image-tags.sh "$fixture/.github/scripts/"
cp scripts/release.py "$fixture/scripts/"
(
    cd "$fixture"
    git init -q
    git -c user.name=Test -c user.email=test@example.invalid commit --allow-empty -qm fixture
    commit=$(git rev-parse HEAD)
    check_tags() {
        local version=$1 expected_latest=$2
        : > "$GITHUB_OUTPUT"
        VERSION="$version" REPOSITORY=MARETU01/GoDocs bash .github/scripts/image-tags.sh
        grep -Fx "image=docker.io/maretu01/godocs:$version" "$GITHUB_OUTPUT"
        grep -Fx "sha_image=docker.io/maretu01/godocs:sha-$commit" "$GITHUB_OUTPUT"
        grep -Fx "latest_image=$expected_latest" "$GITHUB_OUTPUT"
        test "$(wc -l < "$GITHUB_OUTPUT")" -eq 3
    }
    check_tags v0.1.0 docker.io/maretu01/godocs:latest
    git tag v1.9.0
    git tag v1.10.0
    git tag v9.0.0-rc.1
    git tag v99.01.0
    check_tags v1.9.0 ''
    check_tags v1.10.0 docker.io/maretu01/godocs:latest
    check_tags v9.0.0-rc.1 ''
    check_tags v2.0.0 docker.io/maretu01/godocs:latest
)
