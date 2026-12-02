# 前端

[English](README.md) · [开发指南](../docs/DEVELOPMENT.zh-CN.md)

GoDocs 使用 React、严格模式 TypeScript 和 Vite。开发服务器将 `/api` 代理至 GoDocs，生产构建将 Vite 产物嵌入 Go 可执行文件。

- `src/config/features.ts` 定义导航和功能入口。
- `src/pages/` 存放路由页面，`src/features/` 存放按需加载的编辑器和预览模块。
- `src/services/api.ts` 管理传输逻辑与 API 类型，页面组件通过服务调用 API。
- `src/contexts/` 在切换路由时保留上传和任务状态。任务使用 SSE，断开时回退到轮询。
- `src/i18n/locales/` 提供英文和简体中文资源，修改时同步两套键。
- `e2e/` 使用新建数据目录测试嵌入式二进制，或连接明确配置的一次性 Office 工作区。

前端变更后从仓库根目录运行 `make check` 和 `make test-e2e`。可单独执行 `npm --prefix frontend run lint`、`npm --prefix frontend run typecheck` 和 `npm --prefix frontend test`。使用键盘和窄屏验证关键流程。[系统架构](../docs/ARCHITECTURE.zh-CN.md)
