# 系统架构

[English](ARCHITECTURE.md)

参考 GoThrough 默认分支的 [d6344dc](https://github.com/MARETU01/gothrough/tree/d6344dcfb4646dafd86c237ac5adb2f525f6bd4c)。GoDocs 延续 Go/Gin、React/Vite、YAML 与环境变量、应用级上传队列、条件保存、跨平台目录锁和前端嵌入构建。

| 目录 | 职责 |
| --- | --- |
| `cmd/`、`internal/config/` | 启动、TLS、可选 QUIC、配置与关闭 |
| `internal/router/`、`internal/handler/` | 路由、认证、同源检查、流式响应 |
| `internal/model/`、`internal/format/` | API 类型、格式校验和空白文档 |
| `internal/storage/`、`internal/service/` | 根目录约束、文档索引、版本与任务 |
| `internal/engine/` | 转换注册表、引擎适配与浏览器处理描述 |
| `internal/webassets/`、`frontend/src/` | 前端嵌入、页面、编辑器、任务状态与国际化 |
| `testdata/`、`scripts/`、`.github/` | 测试样例、脚本和自动化工作流 |

服务验证配置和证书后锁定数据目录。文档内容以不可变文件保存在 `versions/`，保存时计算 SHA-256 并检查当前版本。替换 `documents/catalog.json` 一次性发布文档元数据、活动版本及历史。恢复会提交一个新版本。启动时检查版本引用和文件大小，再回收未被目录索引引用的版本和写入临时文件。

转换任务使用硬链接固定输入版本。任务 JSON、输入与结果保存在本地。固定工作池控制并发，支持取消、超时、重启恢复和到期清理。PDF 密码只在内存中传递。SSE 推送实际阶段，浏览器用轮询补充断线恢复。

上传和任务队列位于工作台之上。工作台在浏览器中保存分屏结构、标签顺序、活跃标签、固定状态、侧栏宽度和已展开的目录。每个文档 ID 只有一个打开的编辑视图。React 保持这些视图的 DOM 容器不变，布局只更新它们的位置，因此移动标签页时会保留编辑状态与 Office iframe。工作台沿用原有路由，支持直接链接和浏览器历史导航。文本编辑使用 ETag 和本地草稿恢复。

工作台所有入口均启用跨源隔离。Office 编辑标签首次可见时，工作台启动 ZetaOffice WebAssembly 及其 Worker。浏览器读取指定的不可变版本，在虚拟文件系统中编辑，并携带 ETag 将导出的 OOXML 提交给 GoDocs。服务端验证格式后通过现有存储发布版本。内嵌可执行文件与默认单容器部署使用同一流程。[Office 编辑](EDITORS.zh-CN.md)

## 恢复与引擎选择

持久化的排队任务可使用原有输入固定项和参数恢复。中断任务或依赖已丢失内存凭据的任务需要重试或重新提交。能力注册表汇集内置处理器和配置或发现的 CLI 适配器。每个外部任务使用私有工作目录、受限上下文和最少环境变量。Linux 增加 Landlock 和 seccomp，输出在发布前会被检查。[格式矩阵](FORMATS.zh-CN.md)

## 混合处理

每项操作在原有服务器能力旁提供 Provider 描述。前端检测浏览器 API 和本地资源，再按用户偏好选择可用引擎。浏览器引擎不进入 Go 任务执行器。应用级浏览器队列一次运行一个任务，按版本 ID 流式读取不可变数据，以会话内会到期的对象 URL 提供结果。[架构决策](adr/0003-browser-processing.zh-CN.md)

默认构建嵌入 Pandoc 的 WASI 模块和 LibreOffice 的协作线程 WebAssembly 运行时。Pandoc 在 GoDocs 读取固定版本的输入时于 Worker 中启动。LibreOffice 在读取并验证固定版本的输入后按需启动，使用独立安全响应头的短期同源无界面 iframe。为降低 WebKit 中任务页面跳转受到阻塞的风险，暂时禁用 LibreOffice 的提前初始化。

PDF 转 Word 从 PDF.js 的视口坐标、文字项、字体对象、标签树和绘制操作中取得带位置的文字与图形区域。扫描区域由 Tesseract TSV 提供词框。可取消的布局 Worker 按基线聚合文字，恢复词间距，分析分栏和表格单元格，并生成可编辑段落与 OOXML 关系。生成器按源基线定位 Word 行框，并可在识别出的续接段落内保留分页符。原版式保留模式使用相同的页面几何，每页嵌入一幅图像。[格式](FORMATS.zh-CN.md)
