SHELL := /bin/sh
GO ?= go
NPM ?= npm
NODE ?= node

.PHONY: install dev backend frontend assets build test test-race test-e2e clean help

install:
	$(GO) mod download
	$(NPM) --prefix frontend ci

dev:
	$(NODE) scripts/dev.mjs

backend:
	$(GO) run ./cmd

frontend:
	$(NPM) --prefix frontend run dev

assets:
	$(NPM) --prefix frontend run build
	$(NODE) scripts/assets.mjs

build: assets
	mkdir -p release
	$(GO) build -trimpath -tags embedweb -o release/godocs$(if $(filter Windows_NT,$(OS)),.exe) ./cmd

test: assets
	$(GO) test ./...
	$(GO) vet ./...
	$(GO) test -tags embedweb ./...
	$(NPM) --prefix frontend run lint
	$(NPM) --prefix frontend test

test-race:
	$(GO) test -race ./...

test-e2e: build
	$(NPM) --prefix frontend run test:e2e

clean:
	$(NODE) scripts/clean.mjs

help:
	@printf '%s\n' 'install    Download pinned dependencies' 'dev        Start Go and Vite' 'build      Build embedded executable' 'test       Run Go and frontend checks' 'test-race  Run Go race detector' 'test-e2e   Run Playwright against the embedded executable' 'clean      Remove generated assets and binaries'
