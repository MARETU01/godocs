# 前端

[English](README.md) · [开发指南](../docs/DEVELOPMENT.zh-CN.md)

GoDocs 使用 React、严格模式 TypeScript 和 Vite。开发服务器将 `/api` 代理至 GoDocs，生产构建将 Vite 产物嵌入 Go 可执行文件。

- `src/features/workbench/` 管理活动栏、文件树、启动器、分屏布局和编辑会话。
- `src/pages/` 存放路由页面，`src/features/` 存放按需加载的编辑器和预览模块。
- `src/services/api.ts` 管理传输逻辑与 API 类型，页面组件通过服务调用 API。
- `src/contexts/` 在切换路由时保留上传和任务状态。任务使用 SSE，断开时回退到轮询。
- `src/i18n/locales/` 提供英文和简体中文资源，修改时同步两套键。
- `e2e/` 使用新建数据目录测试嵌入式二进制，或连接明确配置的一次性 Office 工作区。

点击 **+** 打开启动器。沿标签栏拖动可排序，拖到另一分屏可移动，拖到分屏边缘可创建新分屏。右键菜单也提供这些操作和固定功能。关闭其他或全部标签时，固定的标签会保留。窄屏可通过分屏选择器切换已保存的分屏。文件树和标签栏支持方向键导航，按 **Shift+F10** 打开菜单。可拖动分隔条，也可聚焦后用方向键调整大小。状态栏可打开任务与引擎详情。

使用活动栏顶部的**关闭侧栏**隐藏当前面板，再点击**展开侧栏**恢复上次打开的面板。桌面端刷新后会保留面板选择及开合状态。

点击活动栏中的**图表详情**查看当前文档。展开 Markdown 条目可查看所在行、Mermaid 预览与源码，或表格的行列数和表头。CSV 文档显示行列数或无效记录。面板会更新未保存的编辑内容。

将文件或文件夹拖入工作台可上传到根目录。放在文件树中的文件夹行或文件管理器的拖放区，可上传到指定目录。拖入的文件夹会保留层级和空目录。文件树菜单也提供**选择文件夹**。上传进度、名称冲突及失败项目可在**任务中心**查看。

Dockview 提供停靠布局、序列化和常驻面板渲染模式。GoDocs 用现有 React 实现所需布局，使 iframe 位置和编辑器释放遵循同一套会话规则，避免引入额外依赖。工作台在浏览器本地保存标签及目录元数据，文本编辑器单独管理草稿内容。[Dockview 渲染文档](https://dockview.dev/docs/core/panels/rendering)

前端变更后从仓库根目录运行 `make check` 和 `make test-e2e`。可单独执行 `npm --prefix frontend run lint`、`npm --prefix frontend run typecheck` 和 `npm --prefix frontend test`。使用键盘和窄屏验证关键流程。[系统架构](../docs/ARCHITECTURE.zh-CN.md)
