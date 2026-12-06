# HTTP API

[English](API.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

接口前缀为 `/api/v1`。JSON 错误包含 `code`、`message`、`requestId`，响应也提供 `X-Request-ID`。启用工作区密码时需要保留登录返回的 HTTP-only Cookie。浏览器写操作执行同源检查。列表使用 `offset` 与 `limit`（1–100）。

## 接口列表

| 方法与路径 | 输入与输出 |
| --- | --- |
| `GET /health`、`GET /auth` | 存活状态、是否需要密码及认证状态 |
| `POST /auth/login`、`POST /auth/logout` | 登录请求为 `{"password":"…"}` |
| `GET /capabilities`、`GET /settings` | 格式能力、引擎运行状态、操作、OCR 语言、限制及可公开的运行配置 |
| `GET /documents` | `folder`、`q`、`format`、`sort`、`recent`、`recursive`、`offset`、`limit`，返回 `{items,total}` |
| `POST /documents` | `{name,folder,kind}`，`kind` 为 `file` 或 `folder`，返回 201。传入 `kind: "folder"` 和 `parents: true` 时，确保目录及其父目录存在并返回 204。 |
| `POST /uploads?name=…&folder=…&parents=true` | 文件原始请求体，可自动创建父目录，返回 201 |
| `GET /documents/:id` | 文档元数据与当前版本 |
| `PATCH /documents/:id`、`POST /documents/:id/copy` | `{name,folder}`。复制会创建新 ID，并为每个文件建立一个初始版本。复制文件夹时包括后代条目。 |
| `DELETE /documents/:id` | 删除文件或空文件夹。传入 `recursive=true` 可一次删除文件夹、后代条目及其版本引用。 |
| `POST /documents/:id/opened` | 记录最近打开状态 |
| `GET /documents/:id/content`、`PUT /documents/:id/content` | UTF-8 文本和 ETag。PUT 支持 MD、TXT 和 CSV，要求 `text/plain` 和 `If-Match`。保存 CSV 时会校验引号。 |
| `GET /documents/:id/preview`、`GET /documents/:id/download` | 安全预览或下载，支持 Range 与 ETag |
| `GET /documents/:id/versions` | 版本历史，最新在前 |
| `GET /documents/:id/versions/:version/download` | 下载历史版本 |
| `POST /documents/:id/versions/:version/restore` | 使用当前 `If-Match` 恢复 |
| `PUT /documents/:id/office` | DOCX、XLSX 或 PPTX 文件字节，MIME 类型须与文档匹配。要求 `If-Match` 并返回更新后的文档和 ETag。 |
| `POST /conversions`、`POST /pdf`、`POST /ocr` | `{operation,documents,...参数}`，`documents` 是有序 ID 数组，返回 HTTP 202 |
| `GET /tasks`、`GET /tasks/:id` | 任务分页列表或单项状态 |
| `GET /tasks/:id/events`、`GET /tasks/:id/result` | SSE 任务事件和结果下载 |
| `POST /tasks/:id/cancel`、`POST /tasks/:id/retry` | 取消或重试，重试提供 `{}` 或 `{password}` |

## 版本与条件写入

保存和恢复的 `If-Match` 为带引号的版本 ID。缺少版本时返回 428，格式无效时返回 400，基于过期版本提交不同内容时返回 409。未发生中间变更时，重复提交已发布的相同内容会返回当前版本。文件改名或移动时 ID 保持稳定。删除非空文件夹需显式传入 `recursive=true`。

## 转换与任务

转换参数由注册表提供。相应工具会接受 `filename`、`pages`、`rotation`、`dpi`、`language`、`text` 或 `password`。图片渲染支持一个页码或一个连续范围，其余页面工具接受逗号分隔的页码和范围。SSE 会传送当前快照，断线后连接会获取最新状态，也可轮询任务资源。任务状态包括 `queued`、`running`、`succeeded`、`failed`、`cancelled`、`interrupted`。SSE 在任务终止或连接达到空闲期限时结束，无法取得百分比时显示处理阶段。

可通过响应的 `X-Request-ID` 对照调试日志中的路由模板。`/api/v1/health` 成功响应表示应用就绪；上传、保存、下载和转换需分别做冒烟测试。[日志](LOGGING.zh-CN.md)

## 处理引擎

操作顶层的 `available` 和 `engine` 继续描述服务器转换器。`providers` 中的条目包含 `id`、`executionTarget`、引擎和状态，以及可选版本、约束和参数。`editorProvider` 描述内置的 DOCX、XLSX 和 PPTX ZetaOffice 编辑器。在前端执行检测前，浏览器条目返回 `available:false` 和 `browserCheck`。服务器任务可传 `providerId` 指定服务器转换器，注册表拒绝浏览器 ID。

默认构建在支持的操作中提供 `pandoc-wasm` 和 `libreoffice-wasm`，条目标记为 `builtin: true` 和 `executionTarget: "browser-wasm"`。前端确认内嵌资源及浏览器的 WebAssembly 特性后启用对应的转换。

`pdf-docx` 的浏览器 `pdfjs-ocr` Provider 提供 `pdfWordMode`、`pages` 和 `language`。设备任务支持 `layout`（默认）、`image` 或 `text`，服务器转换接口拒绝这个浏览器专用选项。[格式](FORMATS.zh-CN.md)

本地任务经认证的历史版本下载端点读取数据并核对 ETag。可用 SubtleCrypto 时同时核对 SHA-256。结果从设备任务列表下载。GoDocs 没有浏览器结果提交端点。需要纳入工作区时，使用已有的受验证上传入口。
