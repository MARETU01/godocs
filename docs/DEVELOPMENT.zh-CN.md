# 开发与测试

[English](DEVELOPMENT.md)

安装 Go 1.27.4、Node.js 26.14.0 和 npm 11.21.3，以仓库版本文件和前端清单为准。Linux、macOS 和 Windows Git Bash 使用 GNU Make。只有 PowerShell 时可运行 `node scripts/build.mjs build`，开发模式可先运行 `node scripts/build.mjs deps` 再运行 `node scripts/dev.mjs`。

```sh
make install
make dev
make -j2 build check
```

`make backend` 和 `make frontend` 分别启动开发版 Go 和 Vite。Vite 默认将 API 请求代理到 `http://127.0.0.1:9816`，使用 `GODOCS_DEV_API_TARGET` 覆盖。`make` 构建并准备前端资源，在 `release/` 写入嵌入式可执行文件和配置模板。已有配置会保留。可覆盖 `GO`、`NODE`、`NPM`、`OUT_DIR`、`OUTPUT`。`OUTPUT` 同时用于 E2E，默认可执行文件后缀由目标 `GOOS` 决定。npm 安装标记位于 `frontend/node_modules`，清单、锁文件、npm 设置或工具链变化会使其失效。单独运行 `make clean`，只清理已知生成路径，保留数据、配置、依赖及自定义输出。

| 命令 | 覆盖范围 |
| --- | --- |
| `make test` | Oxlint、TypeScript、Vitest，以及 Go 普通和 embedweb 模式的 test 和 vet |
| `make check` | 单测、文档相对链接与锚点、工具链版本检查及构建工具回归 |
| `make test-race` | 两种模式下的 Go 竞态检测，需要启用 CGO 和兼容的 C 编译器 |
| `make lint`、`make fmt` | 静态检查、类型检查或格式化 Go 文件 |
| `make test-e2e` | 用 Chromium 和 WebKit 验证临时嵌入式工作区 |

用 `npm --prefix frontend exec -- playwright install chromium webkit` 安装浏览器。Linux 可在同一 npm 入口传入 `playwright install --with-deps chromium webkit`。设置 `GODOCS_CAPTURE_DOCS=1` 后运行 Chromium 的 `screenshots.spec.ts`，将使用合成文档生成截图。

按[配置指南](CONFIGURATION.zh-CN.md)设置引擎路径，然后运行 `GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1`。样例包括带表格、图片和中文的 DOCX、含公式的 XLSX、多页 PPTX 和扫描 PDF。用 `uv run testdata/generate.py` 可重新生成。排查保真度时，使用相同字体与引擎版本，并比较页数、提取文本、OOXML 部件、公式和渲染页。

依赖扫描运行 `go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...` 与 `npm --prefix frontend audit`。PowerShell 用 `$env:NAME = 'value'` 设置环境变量。[前端指南](../frontend/README.zh-CN.md) · [发布指南](RELEASE.zh-CN.md)

## 浏览器处理测试

默认构建后执行 `npm --prefix frontend run test:e2e -- processing.spec.ts`，使用真实的合成 PDF、PNG 和 DOCX。测试可拒绝非 GoDocs Origin 的浏览器请求。重新生成混合识别图片时，将 `GODOCS_TEST_CJK_FONT` 设为已安装 CJK 字体后运行样例生成器。

首次构建前端或启动 Vite 时，构建脚本将锁定版本的浏览器引擎资源准备到 `frontend/.engines`，并校验新下载文件和缓存文件的 SHA-256。端到端测试使用默认嵌入式可执行文件，验证 Pandoc、LibreOffice 转换和浏览器 Office 编辑时阻断第三方来源请求。运行 `make test-office` 可在 Chromium 中测试内嵌可执行文件的编辑与保存。[许可证](LICENSES.zh-CN.md)

交互式 Office 引擎使用 ZetaOffice 滚动下载端点中经校验值锁定的快照。更新快照时应同时更新资源摘要与源码版本，并重新验证 DOCX、XLSX 和 PPTX 的编辑保存流程。

用 `node testdata/generate-pdf-word.mjs` 重建 PDF 转 Word 的合成样例。默认构建完成后运行 `npm --prefix frontend run test:e2e -- processing.spec.ts --grep 'PDF layout|PDF Word modes'`。结构测试检查可编辑 OOXML、同页混合 OCR 和选定的文本参考值。视觉测试用 LibreOffice 打开各模式的 DOCX，核对页数并对比原始 PDF 的位置。Playwright 附带 DOCX、页面对照图和测量数据。[格式](FORMATS.zh-CN.md)
