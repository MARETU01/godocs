# 开发指南

[English](DEVELOPMENT.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 环境要求

| 工具 | 版本或用途 |
| --- | --- |
| Go | 1.27.4，由 [`.go-version`](../.go-version) 和 [`go.mod`](../go.mod) 固定 |
| Node.js | 26.14.0，由 [`.nvmrc`](../.nvmrc) 和前端清单固定 |
| npm | 11.21.3，由 [`frontend/package.json`](../frontend/package.json) 固定 |
| GNU Make 和 POSIX Shell | 在 POSIX Shell 中运行，例如 Windows 上的 Git Bash |
| 其他工具 | 竞态检测需 C 编译器，端到端测试需 Playwright 浏览器，容器验证需 Docker，发布打包需 Python 3 |

除非另有说明，命令均在源码根目录执行。npm 依赖以仓库内的锁文件为准。

## 构建与运行

```sh
make install
make build
cd release
./godocs
```

Windows 在 PowerShell 中运行 `.\godocs.exe`。独立可执行文件默认通过 <http://127.0.0.1:9816> 提供内嵌网页。从输出目录启动，以使用相邻的 `config/config.yaml` 和独立运行数据。 [配置](CONFIGURATION.zh-CN.md)

使用 `make dev` 构建并同时运行 Go 后端和 Vite，也可在两个终端分别运行 `make backend` 和 `make frontend`。打开 Vite 输出的地址。开发后端提供 API，Vite 默认将 `/api` 代理到 `http://127.0.0.1:9816`。可用 `GODOCS_DEV_API_TARGET` 指向其他后端。

未安装 Make 时，可在 PowerShell 或其他 Shell 中使用 Node 构建脚本。

```powershell
node scripts/build.mjs build
node scripts/dev.mjs
```

在新检出的源码上直接启动开发环境时，先运行 `node scripts/build.mjs deps`，再运行 `node scripts/dev.mjs`。

## 依赖与嵌入资源

`make build` 准备依赖、构建 Vite、暂存 `embedweb` 所需资源，并在 `release/` 下生成可执行文件。首次启动 Vite 或构建产物时，会校验浏览器引擎哈希并暂存到 `frontend/.engines/`。位于 `frontend/node_modules/` 的依赖标记随清单、锁文件、npm 设置、平台和工具链更新。单独构建前端会更新 `frontend/dist/`，更新已有可执行文件需要再构建嵌入版本。

可按需设置 Make 的 `GO`、`NODE`、`NPM`、`OUT_DIR` 或 `OUTPUT`。`OUTPUT` 也用于 Make 执行的端到端测试。默认后缀以目标 `GOOS` 为准。本地配置不存在时，构建会在可执行文件旁复制默认模板。请单独运行 `make clean`，避免与构建和测试同时执行。它删除已知的生成文件，并保留本地数据、配置、依赖及自定义输出。

## 检查与持续集成

| 命令 | 覆盖范围 |
| --- | --- |
| `make test` | 前端构建、Oxlint、TypeScript、Vitest，以及普通与 `embedweb` 模式的 Go 测试和 vet |
| `make check` | `make test`、文档检查和 Node 工具测试 |
| `make test-race` | 使用 CGO 和兼容 C 编译器运行两种模式的 Go 竞态检测 |
| `make lint` / `make fmt` | 代码静态检查与类型检查，或格式化 Go 源码 |
| `make test-e2e` | 在一次性嵌入工作区运行 Chromium 和 WebKit 的 Playwright 测试 |
| `make test-office` | 在 Chromium 中实际编辑和保存 Office 文件 |

CI 在 Linux、Windows 和 macOS 检查普通 Go 构建的格式、测试、vet 和编译。嵌入与浏览器任务在 Linux 运行。嵌入任务检查文档、工具、竞态、镜像标签、Compose 部署包和工作流。CI 也扫描 Go 与 npm 依赖。PR、版本标签和手动触发的运行会在 Linux amd64 与 arm64 验证 Compose。确切范围见 [CI 工作流](../.github/workflows/ci.yml)。

### 按需检查

验证文档变更前，用 `node scripts/build.mjs deps` 安装锁定的前端依赖。运行 `node scripts/check-docs.mjs`、`node --test scripts/*.test.mjs` 和 `git diff --check`。文档检查复用前端的 Markdown 和 HTML 解析器。对照源码核查命令和部署说明，必要时运行对应的原生或浏览器测试。 [按任务查看仓库检查要求](../AGENTS.zh-CN.md#按任务阅读与验证)

浏览器安装与单项运行见[前端开发](../frontend/README.zh-CN.md#浏览器流程测试)。可用 `go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...` 和 `npm --prefix frontend audit --audit-level=moderate` 复现依赖检查。

## 验证文档引擎

### 外部命令行引擎

配置各可执行文件路径后，在 POSIX Shell 中启用可选转换测试。

```sh
GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1
```

PowerShell 在 Go 命令前设置 `$env:GODOCS_TEST_EXTERNAL = '1'`。测试使用合成 DOCX、XLSX、PPTX 和扫描 PDF，基础样例可用 `uv run testdata/generate.py` 重新生成。核对保真度时，使用相同字体和引擎版本比较页数、OOXML 部件、公式、提取文字及渲染输出。 [配置](CONFIGURATION.zh-CN.md#处理引擎)

### 浏览器引擎与 Office

构建嵌入式应用后，运行 `npm --prefix frontend run test:e2e -- processing.spec.ts` 验证处理流程。测试使用真实格式的合成文档，并在适用时阻断外部来源请求以验证同源运行。实际编辑和保存用 `make test-office`。ZetaOffice 的滚动下载快照由哈希固定，更换时同时更新上游源码记录，并验证 DOCX、XLSX 和 PPTX 往返。 [许可输入](LICENSES.zh-CN.md)

用 `node testdata/generate-pdf-word.mjs` 重新生成 PDF 转 Word 样例。构建内嵌应用后运行 `npm --prefix frontend run test:e2e -- processing.spec.ts --grep 'PDF layout|PDF Word modes'`。浏览器测试检查可编辑 OOXML 及同页 OCR。在支持 JSPI 的浏览器中，保真度测试还会用内嵌 LibreOffice 转换器打开结果，核对分页和位置。 [格式矩阵](FORMATS.zh-CN.md)

## GitHub Release

仅构建的运行提供用于检查的压缩包。公开发布版本需要通过发布门禁并取得所有者授权。制品矩阵、校验和、Docker Hub 设置与草稿审查见[发布与验证](RELEASE.zh-CN.md)。
