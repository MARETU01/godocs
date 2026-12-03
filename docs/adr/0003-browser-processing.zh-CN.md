# ADR 0003 — 浏览器文档处理

[English](0003-browser-processing.md)

GoDocs 按操作提供 Provider，同时保留服务器任务 API。服务器内置 Goldmark、Excelize 和 pdfcpu。PDF.js 使用浏览器文档 Worker 和有界画布。Tesseract 使用独立 Worker、按浏览器特性选择的 LSTM Core 和本地英文、简体中文模型。每个标签页一次运行一个设备任务，独立于持久化的 Go 队列。设备任务读取固定版本 URL、核验版本，并提供短时有效的本地下载。关闭标签页会中断处理。[API](../API.zh-CN.md) · [安全](../SECURITY.zh-CN.md)

## 引擎决策

| Provider | 决策 |
| --- | --- |
| PDF.js 6.5.438 | 复用预览依赖及本地字符映射、字体和图像解码器，支持文字提取、图片导出和 OCR 光栅化。文本 DOCX 沿用原生生成器的最小 OOXML 结构，并添加显式分页。 |
| Tesseract.js 与 Core 7.0.0 | 锁定两个包。随包提供基础、SIMD、Relaxed SIMD 三种 LSTM Core 及两个锁定的 `4.0.0_best_int` 模型。按固定版本的上游协议直接管理 Worker，允许在初始化过程中终止。 |
| Pandoc 3.10，经由 `pandoc-wasm@1.1.0` | 可选本地浏览器构建。六项转换在 Chromium 和 WebKit 均已验证。使用上游 WASI 适配器的内存文件映射、固定选项与 HTML 清理。该模块不提供本项目的 PDF 转换。默认构建排除此 GPL 二进制，待对应源代码分发条件审核。 |
| LibreOffice / ZetaOffice WASM | 隔离测试适配器能连接官方演示或独立的回环部署。演示依赖 Emscripten 与跨源隔离。Chromium 将合成 DOCX、XLSX、PPTX 转为可提取文本的 PDF。WebKit 加载模块超时。实测演示使用可变的 `zetaoffice_latest` 路径。离线资源与兼容 Origin 策略验证完成前，适配器保持在应用之外。 |
| 后端 WASI | 固定 Pandoc 模块仅导入 WASI Preview 1，导出 GHC reactor API。wazero v1.12.0 的默认特性拒绝该模块的 tag section。启用实验性异常处理后仍无法验证旧版异常指令。项目没有接入服务器 WASM 转换器或新增 Go 运行时依赖。 |

Chromium 在官方隔离演示中冷启动耗时 22.18 秒。观测到 WASM 36,279,250 字节、数据 15,891,013 字节、加载脚本 171,649 字节。合成 Word、表格、幻灯片分别生成 1、2、2 页，用时约 1.23、0.86、0.85 秒，并核对了提取文字。这项实验未建立离线可重现性、中文字体和视觉保真度基准，也未验证 ODF 导出、TXT 转 DOCX、HTML 或 Markdown 转 PDF。与现有 ONLYOFFICE iframe 的兼容试验需要独立隔离 Origin。

浏览器未取得 WASM 峰值内存。可读的 JavaScript 堆指标不包含 Worker 线性内存与原生画布分配。设备限制由应用层执行。wazero 实验在可取消上下文中编译，线性内存上限为 512 MiB。

## Windows amd64 实测

从基线提交重新构建的嵌入式可执行文件为 42,792,448 字节。默认构建为 62,272,000 字节，包含 16,484,671 字节的 OCR 资源和 2,893,960 字节的 PDF.js 配套资源。本地 Pandoc 构建为 121,048,064 字节，其中 WASM 模块为 58,580,800 字节。

一次 Playwright 实测中，Chromium 的英文 OCR 初始化和计算耗时为 404、207 毫秒，WebKit 为 342、180 毫秒。可选 Markdown 转 DOCX 对应为 Chromium 的 504、444 毫秒及 WebKit 的 1,507、509 毫秒。这些时间来自合成文档的界面阶段变化。Chromium 提供了约 10,000,000 字节的主线程 JS 堆读数。

[PDF.js](https://github.com/mozilla/pdf.js) · [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) · [Pandoc WASM](https://github.com/pandoc/pandoc-wasm) · [LibreOffice WASM 构建](https://github.com/LibreOffice/core/blob/master/static/README.wasm.md) · [ZetaOffice 实验示例](https://github.com/allotropia/zetajs/tree/main/examples/convertpdf) · [wazero](https://github.com/tetratelabs/wazero)
