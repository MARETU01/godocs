# 架构

[English](ARCHITECTURE.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

GoDocs 使用 Go/Gin 提供 API，使用 React 和 TypeScript 构建文档工作台。独立可执行文件和 Docker 镜像提供相同的嵌入式网页应用。

## 职责划分

| 位置 | 职责 |
| --- | --- |
| [`cmd/`](../cmd/) 和 [`internal/config/`](../internal/config/) | 加载和验证设置、绑定监听端口、组装和关闭服务 |
| [`internal/router/`](../internal/router/) 和 [`internal/handler/`](../internal/handler/) | 浏览器来源与密码校验、请求准入、流式响应和传输错误 |
| [`internal/model/`](../internal/model/) 和 [`internal/format/`](../internal/format/) | 接口类型、格式识别与验证、空白文档 |
| [`internal/storage/`](../internal/storage/) 和 [`internal/service/`](../internal/service/) | 受限存储、文档目录、版本发布和持久任务 |
| [`internal/engine/`](../internal/engine/) | 能力注册表、Go 转换、PDF 工具及可选命令行适配器 |
| [`internal/webassets/`](../internal/webassets/) 和 [`frontend/`](../frontend/) | 构建标签控制的网页嵌入、浏览器工作台、本地化和浏览器引擎 |

## 启动与存储

启动时校验配置，按需加载 PEM 证书和私钥。打开存储前先绑定 TCP 以及可选 HTTP/3 UDP 监听端口。进程通过 `os.Root` 打开数据目录并持有操作系统排他锁，文档和任务服务共用该根目录。HTTP 和 HTTP/3 共用路由与认证状态。关闭时两个监听器共用 HTTP 关闭期限，随后关闭任务和存储。内嵌版本可在监听就绪后自动打开浏览器。 [配置](CONFIGURATION.zh-CN.md)

## 版本与恢复

文档内容以不可变版本文件存放。替换 `documents/catalog.json` 时同时发布元数据、当前版本和历史。文档服务统一协调写入，ETag 校验避免过期保存覆盖更新的内容。恢复历史版本会发布新的当前版本，文件移动后文档 ID 保持不变。启动时检查目录引用和文件大小，并清理未被引用的版本文件和中断的暂存文件。 [HTTP API](API.zh-CN.md)

## 任务与资源释放

服务器在 `jobs/<id>/` 下为每个精确输入版本创建硬链接。即使文档随后编辑或删除，任务仍可读取原始输入。固定工作进程池为每项任务使用独立的执行上下文，并在发布到 `results/` 前验证输出。JSON 任务记录保存参数和状态，PDF 密码只保存在内存。重启后仍有参数和输入链接的排队任务可继续。中断的任务或丢失凭据的任务需重试或重新提交。过期清理会释放任务数据、结果和输入链接。SSE 发出任务快照，断线时前端可回退到轮询。

外部适配器使用独立工作目录、时间限制和受限环境。Linux 另有 Landlock 和 seccomp 约束。能力注册表说明可用的服务器引擎、格式和参数。 [格式与限制](FORMATS.zh-CN.md) · [安全](SECURITY.zh-CN.md)

## 前端状态

应用在路由之上管理上传和任务。工作台在浏览器本地保存分屏、当前和固定标签、侧栏偏好及已展开目录。每个已打开文档按 ID 对应一个视图。调整分屏时移动稳定 DOM 视图的位置，从而保留编辑状态和 Office iframe。路由支持直接打开链接与浏览器历史。文本编辑使用条件写入和本地草稿。 [前端开发](../frontend/README.zh-CN.md)

浏览器读取选中的不可变 Office 版本并按需启动同源 ZetaOffice 编辑器。导出的 OOXML 连同版本 ETag 一起提交，服务器校验包内容并通过文档存储发布。工作台路由及编辑器资源提供内嵌引擎所需的隔离响应头。 [Office 编辑](EDITORS.zh-CN.md)

## 浏览器处理

操作能力同时列出浏览器和服务器引擎。前端检测浏览器 API 和本地资源，再根据用户偏好选择可用引擎。浏览器队列在每个标签页一次运行一个任务。设备任务下载不可变版本，以临时本地地址提供结果。 [浏览器处理决策](adr/0003-browser-processing.zh-CN.md)

默认构建提供 Pandoc WASI、协作式 LibreOffice WASM 转换器、PDF.js 与 Tesseract 资源。Pandoc 在 Worker 中运行。LibreOffice 在校验输入后创建短时同源 iframe 进行 PDF 转换。PDF 转 Word 使用 PDF.js 文字和图形、OCR 词框及可取消的 Worker 生成可编辑 OOXML。原版式保留模式按 PDF 几何尺寸嵌入页面图像。 [转换行为与限制](FORMATS.zh-CN.md)
