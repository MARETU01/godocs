# GoDocs Frontend

English | [简体中文](README.zh-CN.md)

[Documentation index](../docs/README.md) · [Project README](../README.md)

The browser workbench uses React, strict TypeScript, and Vite. See the [workbench guide](../docs/WORKBENCH.md) for user controls and the [architecture](../docs/ARCHITECTURE.md#frontend-state) for editor state boundaries.

## Development and Checks

Install the [pinned tools](../docs/DEVELOPMENT.md#requirements). From the repository root, run `make dev` to start both services, or run `go run ./cmd` and the following in separate terminals.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite proxies `/api` to `http://127.0.0.1:9816` by default. Set `GODOCS_DEV_API_TARGET` for another backend. Production serves the SPA from the embedded Go executable. The frontend build also verifies and stages the pinned browser assets.

```sh
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
```

Unit and component tests use Vitest, jsdom, and Testing Library. Use `make check` for the repository-wide checks. [Checks and CI](../docs/DEVELOPMENT.md#checks-and-continuous-integration)

## Code Entry Points

| Path | Responsibility |
| --- | --- |
| [`src/pages/`](src/pages/) | Route views for documents, tools, previews, editing, and settings |
| [`src/features/workbench/`](src/features/workbench/) | Activity bar, explorer, launcher, pane layout, and document sessions |
| [`src/contexts/WorkspaceProvider.tsx`](src/contexts/WorkspaceProvider.tsx) | Application upload and task state across navigation |
| [`src/services/api.ts`](src/services/api.ts) | API requests and wire types |
| [`office-editor/`](office-editor/) | Source for the same-origin Office editor frame and worker controls |
| [`src/i18n/`](src/i18n/) | Language selection and dictionaries |
| [`e2e/`](e2e/) | Browser flows, synthetic test documents, and screenshot capture |

Keep API transport in services. Keep upload and task state above document routes. Tasks use SSE with a polling fallback. The workbench manages pane layout in React and keeps document views mounted in stable DOM positions during tab changes. Separate draft state preserves text edits. Office frames mount on demand, and the editor session controls determine when a clean background frame can be released. [Office session lifecycle](../docs/EDITORS.md#tabs-and-recovery)

## Browser Workflow Tests

From the repository root, install the browser runtimes and run the suite against the embedded executable.

```sh
npm --prefix frontend exec -- playwright install chromium webkit
make test-e2e
```

On Linux, add `--with-deps` to the Playwright install command when system dependencies are needed. Playwright creates temporary configuration and data and starts a local GoDocs binary on port 19816. `GODOCS_E2E_PORT` selects another port, and `GODOCS_E2E_BINARY` selects an existing embedded build. `GODOCS_E2E_BASE_URL` opts into an already running disposable deployment. Tests can modify its files.

Use Chromium for the live Office suite. Select a browser and spec directly when debugging an affected flow. Test keyboard navigation and narrow layouts when changing the workbench. Playwright's viewport tests use browser simulation.

```sh
npm --prefix frontend run test:e2e -- --project=chromium tabbed-workspace.spec.ts
```

To update the README images, build the executable and run the Chromium capture spec against the isolated local server. The spec writes both language images with synthetic documents. Review both images and their descriptions.

```sh
GODOCS_CAPTURE_DOCS=1 npm --prefix frontend run test:e2e -- --project=chromium screenshots.spec.ts
```

## Internationalization

`src/i18n/index.ts` selects English or Simplified Chinese from the saved choice or browser language, and updates the HTML `lang`. Use `useTranslation()` and named keys in components. Keep matching keys and interpolation parameters in `src/i18n/locales/en.json` and `zh-CN.json`. Translate displayed task status and notices at render time so that language changes reach currently open views. Review long labels on narrow screens and run the locale tests with `npm --prefix frontend test`.
