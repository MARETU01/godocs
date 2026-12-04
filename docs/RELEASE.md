# Release and verification

[简体中文](RELEASE.zh-CN.md)

GoDocs is released as one GoDocs image on Docker Hub for linux/amd64 and linux/arm64. The GitHub Release draft includes the version-pinned Compose archive and its SHA-256 checksum. The image and locally built embedded executables include the browser Office editor. Native executables can run independently after the embedded build.

## Build and verify

The reusable CI checks backend tests on Linux, Windows and macOS, runs embedded browser tests and dependency scans, builds the image on both Linux architectures, and exercises a disposable Compose project. The amd64 runner also runs synthetic DOCX, XLSX and PPTX browser edit/save tests on default and custom ports. A branch run of the release workflow can run the gates without publishing.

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

The workflow validates the version and commit, publishes the versioned manifest with SBOM and provenance, verifies architecture and revision labels on retries, and updates the Git SHA and eligible stable aliases. Approve publication of the GitHub Release draft separately after verifying the archive and image. [License review](LICENSES.md) · [Deploy](DOCKER.md)
