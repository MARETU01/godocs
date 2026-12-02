# Frontend

[简体中文](README.zh-CN.md) · [Development](../docs/DEVELOPMENT.md)

GoDocs uses React, strict TypeScript and Vite. The development server proxies `/api` to GoDocs. Production builds embed the Vite output in the Go executable.

- `src/config/features.ts` defines navigation and feature entry points.
- `src/pages/` contains route views and `src/features/` contains lazy editor and preview modules.
- `src/services/api.ts` owns transport and API types. Keep requests out of view components.
- `src/contexts/` retains upload and task state across routes. Tasks use SSE with polling fallback.
- `src/i18n/locales/` contains matching English and Simplified Chinese resources. Keep both key sets in sync.
- `e2e/` runs against an embedded binary and fresh data directory, or the explicitly configured disposable Office workspace.

Run `make check` and `make test-e2e` from the root for frontend changes. For focused checks, use `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck` and `npm --prefix frontend test`. Verify key flows with a keyboard and a narrow viewport. [Architecture](../docs/ARCHITECTURE.md)
