# ADR 0002 — 共享构建与显式发布

[English](0002-build-and-release.md) | 简体中文

[文档索引](../README.zh-CN.md) · [项目 README](../../README.zh-CN.md)

本文保留早期工程审查的记录。当前发布使用一个镜像并默认部署 Office。[现行发布流程](../RELEASE.zh-CN.md)

本次审查比较 GoDocs 的 `fa620fdf7b6e2689eec4d0b05cd733623d880136506c5c2c70dc05944ee99721` 和 GoThrough 默认分支的 `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`。覆盖根目录和前端 README、文档、AGENTS、Makefile、Docker 与 Compose、配置示例、忽略规则和属性、工具链与锁文件、脚本、部署文件和 GitHub 工作流。

## 历史审查发现

| 分类 | 差异与处理 |
| --- | --- |
| 已存在 | 两项目使用 Go/Gin、React/Vite 和 YAML 加环境变量。GoDocs 已具备嵌入构建、依赖锁定、Compose profile、真实文档样例、引擎隔离和真实 Office 测试。 |
| 需要改进 | 采用 GoThrough 的默认 Make 构建、共享资源、BuildKit 缓存和日志轮转。增强依赖标记失效规则，先暂存资源再替换，分离 Office 与普通环境示例，并验证持久化、TLS 和自定义端口。 |
| 缺少 | 补齐六目标制品检查、仅构建流程的原生测试、可复用冒烟、结构化 Issue 模板、双语发布和日志文档及可核查的草稿重试顺序。 |
| 所有者授权发布 | GoDocs 沿用 GoThrough 的 Docker Hub 凭据和仓库命名方式，旧工作流推送经所有者授权的版本标签后自动发布轻量镜像，保留手动补发能力；Docker 发布与 GitHub Release 草稿是独立任务，均需通过 CI 与 Office 集成。稳定版 latest 和 SHA 别名沿用 GoThrough 规则。Office、外部引擎许可证、隔离检查和不同架构的验证分别设有验收要求。 |

运行时决策继续遵循 [ADR 0001](0001-local-store-and-engines.zh-CN.md)。[GoDocs 审查版本](https://github.com/MARETU01/godocs/tree/fa620fdf7b6e2689eec4d0b05cd733623d880136506c5c2c70dc05944ee99721) · [GoThrough 审查版本](https://github.com/MARETU01/gothrough/tree/d6344dcfb4646dafd86c237ac5adb2f525f6bd4c)
