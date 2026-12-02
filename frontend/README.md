# Frontend

See the [development guide](../docs/DEVELOPMENT.md) for environment and verification. The frontend uses React, strict TypeScript and Vite. Vite proxies `/api` to GoDocs and the production assets are embedded by the root build scripts.

- `src/config/features.ts` defines navigation and quick entry points.
- `src/pages/` contains route views, with lazy editor and preview modules in `src/features/`.
- `src/services/api.ts` defines transport and API types.
- `src/contexts/` retains uploads and task status during navigation.
- `src/i18n/locales/` contains complete English and Simplified Chinese resources.
- `e2e/` runs against the built Go binary with a fresh local data directory.
