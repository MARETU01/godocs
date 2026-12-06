# Release and Verification

English | [简体中文](RELEASE.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Release Artifacts

The project publishes Docker images to Docker Hub for Linux amd64 and arm64. The GitHub Release draft collects six standalone archives, one version-pinned Compose archive, and `SHA256SUMS.txt`.

| Platform | Architectures | Archive suffix |
| --- | --- | --- |
| Windows | amd64, arm64 | `windows-<arch>.zip` |
| Linux | amd64, arm64 | `linux-<arch>.tar.gz` |
| macOS | amd64 (Intel), arm64 (Apple silicon) | `darwin-<arch>.tar.gz` |

Each standalone archive includes the embedded executable, configuration template, and notices. Extract and run from the output directory. Check the archive against its SHA-256 in `SHA256SUMS.txt`. For example, run `sha256sum --check SHA256SUMS.txt` with all release archives in the same directory, or compare an individual Windows download using `Get-FileHash -Algorithm SHA256`. [Quick start](../README.md#download-a-release)

## Build and Verify

From Actions, run [Build and release GoDocs](../.github/workflows/release.yml) with a branch selected and `publish` disabled. The workflow runs reusable CI, stages the validated web assets and notices, and cross-compiles all six targets. The packager checks each executable's format and architecture. Download the standalone archives from the run's Artifacts. Cross-compilation and archive inspection cover packaging; native smoke tests verify runtime behavior.

CI runs Go checks across Linux, Windows, and macOS. The Compose gate builds the image on Linux amd64 and arm64 and tests persistence. It runs browser conversion and live DOCX, XLSX, and PPTX editing and saving on amd64, including custom ports and an HTTPS origin. [Checks and CI](DEVELOPMENT.md#checks-and-continuous-integration)

To package and inspect a local Compose archive with Python 3:

```sh
python3 scripts/release.py stack v0.0.0-dev docker.io/maretu01/godocs:v0.0.0-dev artifacts
python3 -m zipfile -e artifacts/godocs-v0.0.0-dev-compose.zip artifacts/compose
docker compose -f artifacts/compose/compose.yaml config --quiet
```

## Docker Hub Settings

In GitHub repository **Settings → Secrets and variables → Actions**, configure the following for owner-authorized publication.

| Kind | Name | Purpose |
| --- | --- | --- |
| Secret | `DOCKERHUB_USERNAME` | Docker Hub account |
| Secret | `DOCKERHUB_TOKEN` | Docker Hub token with push access |
| Variable | `DOCKERHUB_REPOSITORY` | Optional `namespace/name`; defaults to the Docker Hub username and GitHub repository name, lowercased |
| Variable | `DOCKERHUB_DISTRIBUTION_APPROVED` | Set to `true` after the owner reviews corresponding source and notices |

[License review](LICENSES.md#review-before-distribution)

## Publish a Version

1. After owner authorization and verification, push an unused SemVer tag with a `v` prefix pointing to a commit in `main` history. To retry, dispatch the workflow on the existing tag with `publish` enabled.
2. CI and successful native packaging gate Docker publication. The workflow publishes a versioned manifest with SBOM and provenance. A retry verifies the existing image's two architectures, version, and commit labels. A `sha-<full-commit-sha>` alias points to that manifest. Only the highest stable version among Git tags updates `latest`.
3. After image publication, the workflow builds the Compose archive, verifies checksums for all seven archives, and creates or updates a draft release. Hyphenated prerelease versions create prerelease drafts. The workflow uses the repository's built-in token for the draft and refuses to replace assets of an already published release.
4. Verify the uploaded archives, image, and generated notes before the owner separately approves publishing the GitHub Release. [Docker deployment](DOCKER.md)
