# Release and verification

[简体中文](RELEASE.zh-CN.md)

GoDocs publishes a Docker Hub image for Linux amd64 and arm64. The GitHub Release draft collects six standalone executable archives, the version-pinned Compose archive and a shared `SHA256SUMS.txt`.

| Platform | Architectures | Archive suffix |
| --- | --- | --- |
| Windows | amd64, arm64 | `windows-<arch>.zip` |
| Linux | amd64, arm64 | `linux-<arch>.tar.gz` |
| macOS | amd64 (Intel), arm64 (Apple silicon) | `darwin-<arch>.tar.gz` |

Each archive includes the embedded executable, configuration template and license notices. Extract it, open the extracted directory and run `./godocs` or `.\godocs.exe` on Windows. The executable includes the browser Office editor. Compare the archive's SHA-256 with its entry in `SHA256SUMS.txt`.

## Build and verify

The reusable CI checks backend tests on Linux, Windows and macOS, runs embedded browser tests and dependency scans, builds the image on both Linux architectures, and exercises a disposable Compose project. The amd64 runner also runs synthetic DOCX, XLSX and PPTX browser edit/save tests on default and custom ports. The six release builds reuse the validated frontend assets and check the executable target before packaging. Run the release workflow on a branch with `publish` disabled to download the six archives from the workflow's Artifacts.

To package a stack locally for inspection, use Python 3.

~~~sh
python3 scripts/release.py stack v0.0.0-dev docker.io/maretu01/godocs:v0.0.0-dev artifacts
unzip -d artifacts/compose artifacts/godocs-v0.0.0-dev-compose.zip
docker compose -f artifacts/compose/compose.yaml config --quiet
~~~

## Publish

Version tags must be SemVer tags on main. An authorized tag push, or manually selecting an existing tag and enabling publication, runs the release gates. Set the following in GitHub repository **Settings → Secrets and variables → Actions**.

| Kind | Name | Purpose |
| --- | --- | --- |
| Secret | `DOCKERHUB_USERNAME` | Docker Hub account |
| Secret | `DOCKERHUB_TOKEN` | Docker Hub access token with push access |
| Variable | `DOCKERHUB_REPOSITORY` | Optional repository in `namespace/name` form |
| Variable | `DOCKERHUB_DISTRIBUTION_APPROVED` | Set to `true` after the owner completes the corresponding-source and notice review for the distributed image |

The workflow validates the version and commit, publishes the versioned manifest with SBOM and provenance, verifies architecture and revision labels on retries, and updates the Git SHA and eligible stable aliases. The draft requires all six native archives and the Compose archive. Approve publication of the GitHub Release draft separately after verifying the archives and image. [License review](LICENSES.md) · [Deploy](DOCKER.md)
