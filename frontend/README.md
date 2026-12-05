# Frontend

[简体中文](README.zh-CN.md) · [Development](../docs/DEVELOPMENT.md)

GoDocs uses React, strict TypeScript and Vite. The development server proxies `/api` to GoDocs. Production builds embed the Vite output in the Go executable.

- `src/features/workbench/` owns the activity bar, file tree, launcher, pane layout and editor session controls.
- `src/pages/` contains route views and `src/features/` contains lazy editor and preview modules.
- `src/services/api.ts` owns transport and API types. Keep requests out of view components.
- `src/contexts/` retains upload and task state across routes. Tasks use SSE with polling fallback.
- `src/i18n/locales/` contains matching English and Simplified Chinese resources. Keep both key sets in sync.
- `e2e/` runs against an embedded binary and fresh data directory, or the explicitly configured disposable Office workspace.

Use **+** for the launcher. Drag a tab along the strip to reorder it, onto another pane to move it, or to a pane edge to split. The tab menu also provides these actions and pinning. Pinned tabs stay open when closing other or all tabs. On a narrow screen, the pane selector switches between saved panes. Use arrow keys in the file tree or tab strip and **Shift+F10** for their context menus. Drag separators or focus them and use arrow keys to resize. The status bar links to tasks and engine details.

Use **Close sidebar** at the top of the activity bar to hide the current panel. **Expand sidebar** reopens the last panel. On desktop, its visibility and selection are remembered across reloads.

Open **Chart details** in the activity bar to inspect the focused document. Expand a Markdown entry to view its source line, Mermaid preview and source, or table dimensions and headers. For CSV, the panel displays the row and column counts or an invalid record. The panel uses the current editor content, including unsaved changes.

Drag files or folders into the workbench to upload at the root. Drop them on a folder row or in the file manager’s drop area to upload into that directory. Folder drops preserve nested paths and empty folders. The file tree menu also offers **Choose folder**. Uploads, including conflicts and failed items, appear in **Task center**.

Dockview provides a docking grid, persistence and an always-mounted panel renderer. GoDocs implements the required layout in React so stable iframe placement and editor release follow the same session rules without another dependency. The persisted layout stores tab and folder metadata locally. Text editors manage draft content separately. [Dockview renderer](https://dockview.dev/docs/core/panels/rendering)

Run `make check` and `make test-e2e` from the root for frontend changes. For focused checks, use `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck` and `npm --prefix frontend test`. Verify key flows with a keyboard and a narrow viewport. [Architecture](../docs/ARCHITECTURE.md)
