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

With owner authorization, dispatch the workflow against an existing version tag with `publish` enabled. The workflow runs standard CI and live Office integration on that exact revision, verifies the archives again, creates or updates a draft GitHub Release and builds the attested multi-arch Lightweight image. It writes one version tag to GHCR and includes OCI SBOM and provenance. The GitHub Release stays in draft until the owner reviews the assets and publishes it. Full is built for local and CI validation and needs separate owner authorization and license review for public distribution. [Licenses](LICENSES.md)

A published GitHub Release stops the workflow before draft writes. If an image push fails, the Release remains a draft and the run fails. Rerun the same tag after fixing the cause. The draft assets can be refreshed; an existing matching multi-arch image is reused after checking each platform's revision and version metadata. Conflicting or unverifiable image state fails the run for owner investigation. Before making the draft public, confirm the archive manifest, the required image architectures and the attestations. [Release workflow](../.github/workflows/release.yml)

## Browser resource provenance

The default frontend build embeds OCR models, LSTM cores, the worker and PDF.js resources from the locked npm tree. Requests load the assets from the GoDocs origin and cache them under package-version paths or Vite hashes. The release workflow fixes `GODOCS_EXPERIMENTAL_PANDOC=0`. The default SBOM covers the shipped production packages. [Licenses](LICENSES.md)
