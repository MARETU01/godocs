# syntax=docker/dockerfile:1
ARG NODE_VERSION=26.14.0
ARG GO_VERSION=1.27.4
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-bookworm-slim AS frontend
WORKDIR /src/frontend
COPY frontend/package*.json frontend/.npmrc ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY scripts/notices.sh /src/notices.sh
COPY deploy/tessdata.LICENSE /src/tessdata.LICENSE
COPY .nvmrc ./
RUN test "$(node -p process.versions.node)" = "$(cat .nvmrc)" \
    && test "npm@$(npm --version)" = "$(node -p "require('./package.json').packageManager")"
COPY frontend/ ./
RUN --mount=type=cache,target=/src/frontend/.engines npm run build \
    && sh /src/notices.sh npm . /src/tessdata.LICENSE > /src/npm-notices.txt \
    && test -s /src/npm-notices.txt

FROM --platform=$BUILDPLATFORM golang:${GO_VERSION}-bookworm AS build
ARG TARGETOS
ARG TARGETARCH
WORKDIR /src
COPY go.mod go.sum .go-version ./
RUN test "$(go env GOVERSION)" = "go$(cat .go-version)"
RUN go mod download all
COPY scripts/notices.sh ./
RUN sh notices.sh go > /src/go-notices.txt && test -s /src/go-notices.txt
COPY cmd/ ./cmd/
COPY internal/ ./internal/
COPY --from=frontend /src/frontend/dist/ ./internal/webassets/dist/
RUN --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -tags embedweb -o /out/godocs ./cmd

FROM debian:trixie-slim AS runtime
ARG VERSION=dev
ARG REVISION=unknown
LABEL org.opencontainers.image.title="GoDocs" \
      org.opencontainers.image.description="Self-hosted document workbench" \
      org.opencontainers.image.source="https://github.com/MARETU01/godocs" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="$VERSION" \
      org.opencontainers.image.revision="$REVISION"
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 10001 godocs && useradd -u 10001 -g godocs -d /app --no-create-home godocs \
    && install -d -m 0700 -o godocs -g godocs /app/data
WORKDIR /app
COPY --from=build /out/godocs /usr/local/bin/godocs
COPY config/config.yaml ./config/config.yaml
COPY LICENSE /usr/share/doc/godocs/LICENSE
COPY docs/LICENSES.md /usr/share/doc/godocs/THIRD-PARTY.md
COPY --from=frontend /src/npm-notices.txt /usr/share/doc/godocs/npm-notices.txt
COPY --from=build /src/go-notices.txt /usr/share/doc/godocs/go-notices.txt
ENV GODOCS_HOST=0.0.0.0 GODOCS_DATA_DIR=/app/data TMPDIR=/app/data/temp
EXPOSE 9816
USER 10001:10001
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=15s --timeout=4s --start-period=10s CMD ["godocs", "-healthcheck"]
ENTRYPOINT ["godocs"]

FROM runtime AS full
ARG TARGETARCH
USER root
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer libreoffice-calc libreoffice-impress poppler-utils tesseract-ocr tesseract-ocr-chi-sim fonts-noto-cjk fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
COPY deploy/pandoc.sha256 /usr/share/doc/godocs/pandoc.sha256
# The upstream binary embeds the templates required by Pandoc's sandbox.
RUN set -eu; cd /tmp; asset="pandoc-3.14-linux-${TARGETARCH}.tar.gz"; \
    curl --fail --silent --show-error --location --retry 3 -o "$asset" "https://github.com/jgm/pandoc/releases/download/3.14/$asset"; \
    grep "  $asset$" /usr/share/doc/godocs/pandoc.sha256 | sha256sum --check --strict; \
    tar -xzf "$asset" -C /usr/local/bin --strip-components=2 pandoc-3.14/bin/pandoc; \
    curl --fail --silent --show-error --location --retry 3 -o pandoc.COPYING.md "https://raw.githubusercontent.com/jgm/pandoc/3.14/COPYING.md"; \
    grep '  pandoc.COPYING.md$' /usr/share/doc/godocs/pandoc.sha256 | sha256sum --check --strict; \
    install -m 0644 pandoc.COPYING.md /usr/share/doc/godocs/pandoc.COPYING.md; \
    rm -f "$asset" pandoc.COPYING.md
ENV GODOCS_LIBREOFFICE=/usr/lib/libreoffice/program/soffice.bin GODOCS_PANDOC=pandoc GODOCS_PDFTOTEXT=pdftotext GODOCS_PDFTOPPM=pdftoppm GODOCS_TESSERACT=tesseract GODOCS_OCR_LANGUAGES=eng+chi_sim
USER 10001:10001

FROM runtime AS lightweight
