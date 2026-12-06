# AGENTS.md

[English](AGENTS.md) | 简体中文

[文档索引](docs/README.zh-CN.md) · [项目 README](README.zh-CN.md)

## 项目与范围

GoDocs 是可自托管的文档工作台，服务器使用 Go/Gin，浏览器客户端使用 React/TypeScript。内嵌可执行文件与单容器部署提供相同的工作区、编辑器、处理引擎和任务界面。修改子系统前，先阅读对应指南和实现。 [架构](docs/ARCHITECTURE.zh-CN.md)

## 事实来源

| 主题 | 依据 |
| --- | --- |
| 构建、工具链与依赖锁 | [Makefile](Makefile)、[Go 模块](go.mod)、[Node 版本](.nvmrc)、[前端清单](frontend/package.json)、[npm 锁文件](frontend/package-lock.json) |
| 启动、配置和端口 | [`cmd/`](cmd/)、[`internal/config/`](internal/config/)、[配置模板](config/config.yaml)、[Compose](compose.yaml) |
| API、来源校验和格式准入 | [路由](internal/router/)、[处理器](internal/handler/)、[接口模型](internal/model/)、[格式校验](internal/format/) |
| 存储、版本、任务生命周期与引擎选项 | [存储](internal/storage/)、[服务](internal/service/)、[引擎](internal/engine/)、[合成样例](testdata/) |
| 浏览器路由、语言和 Office 资源 | [前端指南](frontend/README.zh-CN.md)、[前端源码](frontend/src/)、[Office 桥接层](frontend/office-editor/) |
| CI、打包和发布规则 | [工作流](.github/workflows/)、[脚本](scripts/)、[发布指南](docs/RELEASE.zh-CN.md) |

以模式定义、锁文件、测试和实际行为为依据。变更引擎行为时，用合成文档检查真实输出。文档和实现不一致时，先核实实现。

## 按任务阅读与验证

除非另有说明，命令均从仓库根目录执行。

| 任务 | 先读 | 相关验证 |
| --- | --- | --- |
| API、配置与认证 | [HTTP API](docs/API.zh-CN.md)、[配置](docs/CONFIGURATION.zh-CN.md)、[安全](docs/SECURITY.zh-CN.md) | `make test`、路由集成、TLS、同源和配置检查 |
| 存储、版本或任务 | [架构](docs/ARCHITECTURE.zh-CN.md)、服务和存储测试 | `make test`、`make test-race`、重启和精确版本重试检查 |
| 转换、PDF 或 OCR | [格式](docs/FORMATS.zh-CN.md)、引擎注册表与样例 | `make test`、用合成样例实际转换、检查输出结构 |
| Office | [编辑器](docs/EDITORS.zh-CN.md)、编辑器桥接及保存处理器 | 服务和路由测试、`make test-office`、在一次性 Compose 工作区验证保存 |
| 前端 | [前端指南](frontend/README.zh-CN.md)、相关服务和路由模块 | `make check`、针对性 Chromium 和 WebKit 端到端测试、键盘和窄屏 |
| 构建、Compose 或发布 | [开发](docs/DEVELOPMENT.zh-CN.md)、[Docker](docs/DOCKER.zh-CN.md)、[发布](docs/RELEASE.zh-CN.md) | `make -j2 build check`、actionlint、Compose 校验与冒烟，适用时验证仅构建的独立压缩包 |
| 文档 | 对应源码和两种语言的文档 | `node scripts/check-docs.mjs`、工具测试、命令与事实核对、`git diff --check` |

报告已运行的检查，以及仍未验证的环境。交叉编译、浏览器模拟和原生运行测试各有不同的覆盖范围。

## 环境、开发和生成文件

- 使用 Go 1.27.4、Node.js 26.14.0、npm 11.21.3 和仓库锁文件。POSIX 和 PowerShell 命令见[开发环境要求](docs/DEVELOPMENT.zh-CN.md#环境要求)。
- 用 `make build` 或 `node scripts/build.mjs build` 构建。运行带 `embedweb` 的 Go 检查前先生成资源。用 `make dev` 同时管理 Go 与 Vite 开发进程。
- `config/config.yaml` 是版本控制中的模板，`release/config/config.yaml` 是本地运行配置。保留现有本地设置。用户数据、生成资源、本地配置、日志、证书和二进制文件勿随提交发布。

## 后端、路径和数据规则

- 启动组装放在 `cmd/`，配置放在 `internal/config/`，路由放在 `internal/router/`，接口类型放在 `internal/model/`，处理适配器放在 `internal/engine/`，生命周期状态放在 `internal/service/`。
- 保留各平台存储排他锁、`os.Root` 限制、不可变版本、元数据原子更新和带 ETag 冲突检查的条件写入。
- 固定任务的精确输入版本直到释放。保持取消、超时、异步上下文传递、重试、恢复及有序关闭。
- 通过能力注册表限制格式和选项，并判断引擎是否可用。发布前检查输出，说明保真度限制，保留命令行进程隔离和资源限制。
- Office 编辑器资源和请求保持同源，保留访问控制、文件包验证、防重放和冲突处理、不可变版本下载。日志和追踪应避开文档、凭据及私有地址。 [日志](docs/LOGGING.zh-CN.md)

## 前端和界面规则

- API 请求集中在 `frontend/src/services/`，上传和任务状态位于路由之上。切换标签时维持稳定的编辑会话与正确的保存状态，保留有未保存改动的 Office 会话。
- 中英文翻译键和插值参数保持一致。保留键盘操作、可访问名称、可见焦点和响应式布局。
- 不可信文档使用现有的预览和清理流程。保留同源 iframe 资源与隔离响应头。公开截图使用合成内容。

## Git、PR 和发布

- 修改前检查分支和工作区。使用任务分支与聚焦的提交，本地验证后向 `main` 发起 PR。保留用户无关改动。
- PR 描述实际改动、兼容性及验证。确认远程 CI 结果后再记录通过。涉及清理卷的验证，使用一次性 Compose 项目。
- 创建版本标签、公开发布、发布镜像与合并均需所有者明确授权。分发镜像还需审查第三方许可证。保留 MIT 许可证与随包许可声明。 [发布与验证](docs/RELEASE.zh-CN.md)

## 文档与范围

同步更新主责文档及英文、简体中文版本。仓库文件使用相对链接，语言切换与文档导航保持一致，标题层级相互对应，围栏代码块注明语言。命令示例、文件路径、端口和限制与源码同步。以任务索引为入口，有时间背景的验证结果标记为历史。纯文档任务保留现有架构和依赖。
