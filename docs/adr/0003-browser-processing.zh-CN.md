# ADR 0003 — 浏览器文档处理

[English](0003-browser-processing.md) | 简体中文

[文档索引](../README.zh-CN.md) · [项目 README](../../README.zh-CN.md)

GoDocs 按操作提供 Provider，同时保留服务器任务 API。服务器内置 Goldmark、Excelize 和 pdfcpu。PDF.js 使用浏览器文档 Worker 和有界画布。Tesseract 使用独立 Worker、按浏览器特性选择的 LSTM Core 和本地英文、简体中文模型。每个标签页一次运行一个设备任务，独立于持久化的 Go 队列。设备任务读取固定版本 URL、核验版本，并提供短时有效的本地下载。关闭标签页会中断处理。[API](../API.zh-CN.md) · [安全](../SECURITY.zh-CN.md)

## 引擎决策

| Provider | 决策 |
| --- | --- |
| PDF.js 6.5.438 | 复用预览依赖及本地字符映射、字体和图像解码器，支持文字提取、图片导出和 OCR 光栅化。文本 DOCX 沿用原生生成器的最小 OOXML 结构，并添加显式分页。 |
| Tesseract.js 与 Core 7.0.0 | 锁定两个包。随包提供基础、SIMD、Relaxed SIMD 三种 LSTM Core 及两个锁定的 `4.0.0_best_int` 模型。按固定版本的上游协议直接管理 Worker，允许在初始化过程中终止。 |
| Pandoc 3.10，经由 `pandoc-wasm@1.1.0` | 六项结构转换的默认浏览器引擎。使用上游 WASI 适配器的内存文件映射、固定选项与 HTML 清理。 |
| LibreOffice WASM v0.2.0 | 在支持 JSPI 与共享 WebAssembly 内存的浏览器中，作为 DOCX、XLSX 和 PPTX 转 PDF 的默认引擎。无界面转换 iframe 使用锁定的资源、协作线程和符合 CSP 的脚本加载。该转换框架独立于交互式 Office 编辑器。 |
| 后端 WASI | 固定 Pandoc 模块仅导入 WASI Preview 1，导出 GHC reactor API。wazero v1.12.0 的默认特性拒绝该模块的 tag section。启用实验性异常处理后仍无法验证旧版异常指令。项目没有接入服务器 WASM 转换器或新增 Go 运行时依赖。 |

先前的 ZetaOffice 实验使用了独立隔离的演示页面和可变的资源地址。默认发行版从 GoDocs 二进制提供 v0.2.0 的 gzip 资源。每份输入单独使用一个 iframe，完成或取消时销毁。协作 WASM 线程共享浏览器界面线程，同步转换可能延迟取消。服务器 LibreOffice 支持更多格式，使用服务器安装的字体。

浏览器未取得 WASM 峰值内存。可读的 JavaScript 堆指标不包含 Worker 线性内存与原生画布分配。设备限制由应用层执行。wazero 实验在可取消上下文中编译，线性内存上限为 512 MiB。

## Windows amd64 历史测量

早期同时嵌入两个转换引擎的 Windows amd64 可执行文件实测约 202 MB。以下数据对应当时的实验构建和样例。上游 Pandoc WASM 模块占 58,580,800 字节，LibreOffice 资源以压缩形式保存。

此前的 Playwright 实验中，Chromium 的英文 OCR 初始化和计算耗时为 404、207 毫秒，WebKit 为 342、180 毫秒。Markdown 转 DOCX 对应为 Chromium 的 504、444 毫秒及 WebKit 的 1,507、509 毫秒。这些时间来自合成文档的界面阶段变化。

[PDF.js](https://github.com/mozilla/pdf.js) · [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) · [Pandoc WASM](https://github.com/pandoc/pandoc-wasm) · [LibreOffice WASM 构建](https://github.com/LibreOffice/core/blob/master/static/README.wasm.md) · [ZetaOffice 实验示例](https://github.com/allotropia/zetajs/tree/main/examples/convertpdf) · [wazero](https://github.com/tetratelabs/wazero)
