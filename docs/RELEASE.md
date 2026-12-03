# Releases

[简体中文](RELEASE.zh-CN.md)

## Build and verify

Run **Build release artifacts** manually from GitHub Actions with `publish` disabled. Branch builds receive a development SemVer derived from the commit. Existing `vMAJOR.MINOR.PATCH` and prerelease tags must resolve to the selected revision, which must be an ancestor of `origin/main`. The shared SemVer validator uses a Docker-compatible tag subset without build metadata.

The workflow builds the embedded frontend and CycloneDX SBOM once, then compiles Windows, Linux and macOS for amd64 and arm64. Windows uses ZIP, Linux and macOS use tar.gz. Each archive has a top-level `godocs-<version>-<os>-<arch>` directory with the executable, configuration template, bilingual startup instructions, MIT license, third-party notices, Go build/dependency information and frontend SBOM. CI checks member paths, modes, platform headers and checksums, and unpacks and starts the app on available native runners. Windows arm64 receives structural validation. Download the `verified-release-<version>` artifact and run:

```sh
python3 scripts/release.py verify "$VERSION" artifacts
sha256sum -c SHA256SUMS
```

Run the Python command from the source tree with the artifact directory as its final argument, and the SHA command from the downloaded artifact directory. macOS can use `shasum -a 256 -c SHA256SUMS`. On Windows use `Get-FileHash -Algorithm SHA256` and compare with the manifest. Download the manifest from a trusted source.

## Authorized publication

Pushing an owner-authorized `vMAJOR.MINOR.PATCH` or prerelease tag on main triggers publication automatically. To retry or backfill an existing tag, manually dispatch **Build release artifacts** against that tag with `publish` enabled. Standard CI and live Office integration must pass on the exact revision. The release-draft job verifies the archives and creates or updates a draft GitHub Release; the independent docker-publish job publishes the Lightweight image to Docker Hub for Linux amd64 and arm64 without waiting for archive packaging. The image carries the selected version tag, a `sha-<commit>` alias, an OCI SBOM and provenance. Only the highest stable version tag (numeric SemVer order among fetched tags) updates `latest`; prereleases and older versions do not. Docker smoke builds run on pull requests, tagged releases and manual CI runs; ordinary main pushes run the non-Docker CI checks. The owner separately reviews and publishes the GitHub Release draft. Public distribution of Full requires separate owner authorization and license review. [Licenses](LICENSES.md)

In the GitHub repository, open **Settings → Secrets and variables → Actions → Secrets → New repository secret** and add both values. [GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)

| Repository secret | Value |
| --- | --- |
| `DOCKERHUB_USERNAME` | Docker Hub account username with permission to push to the target image repository |
| `DOCKERHUB_TOKEN` | Docker Hub personal access token with Read and Write permissions for the target repository |

The default image name is `docker.io/<Docker Hub username>/godocs:<version>` in the GoDocs repository. To publish under an organization or to a different image name, set the optional repository **variable** `DOCKERHUB_REPOSITORY` to `namespace/repository`. Enter just the namespace and repository name. The token must have access to that repository. [Docker Hub personal access tokens](https://docs.docker.com/security/access-tokens/personal-access-tokens/)

A published GitHub Release prevents draft writes but does not block the independent Docker job. If an image push fails, the run fails even if draft creation succeeds. Rerun the same tag after fixing the cause. Draft assets can be refreshed; an existing matching multi-arch version image is reused after checking each platform's revision and version metadata. Conflicting or unverifiable version image state fails the run for owner investigation. Docker publications are serialized and aliases are updated from the version manifest, including on retries; if multiple versions share one commit, its SHA alias may point to the most recently published version. Before making the draft public, confirm the archive manifest, the required image architectures and the attestations. [Release workflow](../.github/workflows/release.yml)

## Browser resource provenance

The default frontend build embeds Pandoc, LibreOffice, OCR models and cores, and PDF.js workers and supporting resources. The build verifies the pinned LibreOffice files and Pandoc binary with SHA-256. All six executable builds use the same web assets. Both container targets use the same frontend build. The browser fetches engines from the GoDocs origin as needed and caches them under versioned paths. The frontend SBOM inventories the production npm tree and the pinned LibreOffice build. Archives include browser engine license texts and source references. [Licenses](LICENSES.md)
