.DEFAULT_GOAL := build
SHELL := sh

GO ?= go
NPM ?= npm
NODE ?= node
OUT_DIR ?= release
TARGET_OS := $(shell "$(GO)" env GOOS)
OUTPUT ?= $(OUT_DIR)/godocs$(if $(filter windows,$(TARGET_OS)),.exe)
export GODOCS_GO := $(GO)
export GODOCS_NPM := $(NPM)
export GODOCS_BUILD_OUTPUT := $(OUTPUT)

ifneq ($(filter clean,$(MAKECMDGOALS)),)
ifneq ($(filter-out clean help,$(MAKECMDGOALS)),)
$(error Run clean separately from other targets)
endif
endif

.PHONY: install dependencies dev backend frontend assets build binary test test-race test-e2e test-office lint fmt check clean help

dependencies:
	"$(NODE)" scripts/build.mjs deps

install: dependencies
	"$(GO)" mod download

dev: dependencies
	"$(NODE)" scripts/dev.mjs

backend:
	"$(GO)" run ./cmd

frontend: dependencies
	"$(NPM)" --prefix frontend run dev

assets: dependencies
	"$(NODE)" scripts/build.mjs assets

build: binary
binary: assets
	"$(NODE)" scripts/build.mjs binary

test: assets
	"$(NPM)" --prefix frontend run lint
	"$(NPM)" --prefix frontend run typecheck
	"$(NPM)" --prefix frontend test
	"$(GO)" test ./...
	"$(GO)" vet ./...
	"$(GO)" test -tags embedweb ./...
	"$(GO)" vet -tags embedweb ./...

test-race: assets
	CGO_ENABLED=1 "$(GO)" test -race ./...
	CGO_ENABLED=1 "$(GO)" test -race -tags embedweb ./...

test-e2e: build
	GODOCS_E2E_BINARY="$(OUTPUT)" "$(NPM)" --prefix frontend run test:e2e

test-office: dependencies
	@test -n "$$GODOCS_E2E_BASE_URL" || { echo 'Set GODOCS_E2E_BASE_URL to the disposable Compose workspace.' >&2; exit 1; }
	"$(NPM)" --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off

lint: dependencies
	"$(NPM)" --prefix frontend run lint
	"$(NPM)" --prefix frontend run typecheck
	"$(GO)" vet ./...

fmt:
	gofmt -w cmd internal

check: test
	"$(NODE)" scripts/check-docs.mjs
	"$(NODE)" --test scripts/*.test.mjs

clean:
	"$(NODE)" scripts/clean.mjs

help:
	@printf '%s\n' \
	  'build       Build the embedded executable and install its config template' \
	  'install     Download Go modules and install locked frontend dependencies' \
	  'dev         Start Go and Vite together (backend/frontend run individually)' \
	  'assets      Build and stage the embedded frontend' \
	  'test        Run frontend checks, Go tests and vet in both modes' \
	  'test-race   Run both Go race suites (requires CGO and a C compiler)' \
	  'test-e2e    Run browsers against the built executable' \
	  'test-office Run live editor tests against a disposable Compose workspace' \
	  'lint fmt    Lint/type-check or format Go code' \
	  'check       Run tests plus documentation and tooling checks' \
	  'clean       Remove known generated files, keeping data and configuration'
