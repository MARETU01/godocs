# GoDocs 前端

[English](README.md) | 简体中文

[文档索引](../docs/README.zh-CN.md) · [项目 README](../README.zh-CN.md)

浏览器工作台使用 React、严格模式 TypeScript 和 Vite。使用方法见[工作台指南](../docs/WORKBENCH.zh-CN.md)，编辑状态边界见[架构](../docs/ARCHITECTURE.zh-CN.md#前端状态)。

## 本地开发与检查

安装[固定版本的工具](../docs/DEVELOPMENT.zh-CN.md#环境要求)。在源码根目录使用 `make dev` 同时启动两个服务，也可分别在两个终端运行 `go run ./cmd` 和以下命令。

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite 默认将 `/api` 代理到 `http://127.0.0.1:9816`，可通过 `GODOCS_DEV_API_TARGET` 指向其他后端。生产环境由内嵌 Go 可执行文件提供网页。前端构建同时校验并暂存固定版本的浏览器引擎资源。

```sh
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
```

单元与组件测试使用 Vitest、jsdom 和 Testing Library。运行 `make check` 执行全仓库检查。 [检查与持续集成](../docs/DEVELOPMENT.zh-CN.md#检查与持续集成)

## 代码入口

| 路径 | 职责 |
| --- | --- |
| [`src/pages/`](src/pages/) | 文档、工具、预览、编辑和设置的路由页面 |
| [`src/features/workbench/`](src/features/workbench/) | 活动栏、文件树、启动器、分屏布局与文档会话 |
| [`src/contexts/WorkspaceProvider.tsx`](src/contexts/WorkspaceProvider.tsx) | 跨路由保留的应用级上传与任务状态 |
| [`src/services/api.ts`](src/services/api.ts) | API 请求与接口类型 |
| [`office-editor/`](office-editor/) | 同源 Office 编辑框架及 Worker 控制源码 |
| [`src/i18n/`](src/i18n/) | 语言选择与字典 |
| [`e2e/`](e2e/) | 浏览器流程、合成测试文档及截图脚本 |

API 请求由服务层管理，上传和任务状态位于文档路由之上。任务使用 SSE，断开后回退到轮询。工作台用 React 管理分屏布局，切换标签时保持文档视图的 DOM 位置稳定。独立的草稿状态保留文本修改。Office iframe 按需加载，由编辑会话规则决定何时释放后台的干净实例。 [Office 会话生命周期](../docs/EDITORS.zh-CN.md#标签页与恢复)

## 浏览器流程测试

在源码根目录安装浏览器环境，然后用内嵌可执行文件运行测试。

```sh
npm --prefix frontend exec -- playwright install chromium webkit
make test-e2e
```

Linux 缺少系统依赖时，可在 Playwright 安装命令中加 `--with-deps`。Playwright 创建临时配置和数据，在 19816 端口启动 GoDocs。可用 `GODOCS_E2E_PORT` 更改端口，或用 `GODOCS_E2E_BINARY` 指定已有嵌入构建。通过 `GODOCS_E2E_BASE_URL` 可连接已运行的一次性部署，测试可能修改其中的文件。

Office 真实编辑流程使用 Chromium。排查问题时可指定浏览器与测试文件。修改工作台时请验证键盘操作和窄屏布局，Playwright 的视口测试使用浏览器模拟。

```sh
npm --prefix frontend run test:e2e -- --project=chromium tabbed-workspace.spec.ts
```

更新 README 截图时，先构建可执行文件，再用 Chromium 截图测试连接本地隔离服务。测试使用合成文档，生成两种语言的图片。请核对图片及对应的替代文本。

```sh
GODOCS_CAPTURE_DOCS=1 npm --prefix frontend run test:e2e -- --project=chromium screenshots.spec.ts
```

## 国际化

`src/i18n/index.ts` 按已保存的选择或浏览器语言切换简体中文和英文，并更新 HTML `lang`。组件使用 `useTranslation()` 和命名键，`src/i18n/locales/en.json` 和 `zh-CN.json` 的键与插值参数保持一致。任务状态和提示在渲染时翻译，保证已打开的视图能随语言切换更新。检查窄屏上的长文案，并通过 `npm --prefix frontend test` 运行语言相关测试。
