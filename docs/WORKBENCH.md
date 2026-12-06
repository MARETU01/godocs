# Workbench

English | [简体中文](WORKBENCH.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Add and organize files

Use **Files** in the activity bar to navigate folders. Create a file or folder through the file tree menu or open **+** for the launcher. Use the file menu to rename, move, copy, delete, or download a document. The **Search** panel finds documents across folders.

Drop files or folders on the workbench to upload at the root. Target a folder row or the file manager's drop zone to upload to that folder. Folder drops preserve nested paths and empty folders. Use **Choose folder** in the file tree menu when drop is unavailable. Find upload progress, name conflicts, and failed items in **Task center**. Folder uploads are a group of requests, so some items can finish before another fails.

## Work with tabs and panes

Open several documents, then drag a tab to reorder it, move it to another pane, or dock it at a pane edge. The tab menu also offers splitting, moving, and pinning. Pinned tabs stay open when closing other tabs or all unpinned tabs. On narrow screens, use the pane selector to switch between saved panes.

Use **Close sidebar** to hide the current panel and **Expand sidebar** to reopen the last panel. Drag separators to resize the sidebar or a pane. With a separator focused, use the arrow keys. The arrow keys also navigate the file tree and tab strip. Press **Shift+F10** to open their context menus.

**Chart details** inspects the focused Markdown or CSV document, including current unsaved text. Expand a Markdown entry to see the source line, Mermaid preview and source, or table dimensions and headers. For CSV the panel shows row and column counts or reports an invalid record.

## Save and recover a document

The status bar shows saves, tasks, and engine status. Open a document's version history to download an earlier version or restore it as a new current revision. If another editor saved first, resolve the conflict with the original and latest copies before applying changes.

The browser saves layout, pinned tabs, and expanded folders locally. Text and CSV editors manage draft recovery separately. Save unsaved Office work or download a recovery copy when offered before closing or refreshing the page. [Office and CSV editing](EDITORS.md)

## Choose where to process files

Use **Format conversion**, **PDF**, or **OCR** from the activity bar or launcher. The task form shows available providers. Browser processing reads the selected workspace revisions and runs in the tab. Download local results before closing the session, or upload a result to keep it in the workspace. Server tasks run in the persistent queue. See [formats, provider requirements, and limits](FORMATS.md).
