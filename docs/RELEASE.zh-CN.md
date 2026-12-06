# 发布与验证

[English](RELEASE.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 发布制品

项目在 Docker Hub 发布支持 Linux amd64 和 arm64 的镜像。GitHub Release 草稿包含六个独立压缩包、一个固定镜像版本的 Compose 部署包及 `SHA256SUMS.txt`。

| 系统 | 架构 | 压缩包名称后缀 |
| --- | --- | --- |
| Windows | amd64、arm64 | `windows-<arch>.zip` |
| Linux | amd64、arm64 | `linux-<arch>.tar.gz` |
| macOS | amd64（Intel）、arm64（Apple 芯片） | `darwin-<arch>.tar.gz` |

每个独立包包含内嵌可执行文件、配置模板和许可声明。解压并在输出目录运行。用 `SHA256SUMS.txt` 核对各压缩包的 SHA-256。例如将全部制品放在同一目录运行 `sha256sum --check SHA256SUMS.txt`，或在 Windows 用 `Get-FileHash -Algorithm SHA256` 核对单个下载文件。 [快速开始](../README.zh-CN.md#下载后直接运行)

## 构建与验证

在 Actions 中打开 [Build and release GoDocs](../.github/workflows/release.yml)，选择一个分支并关闭 `publish`。工作流运行可复用 CI，暂存已验证的网页资源和许可声明，并交叉编译六个目标。打包程序核对每个可执行文件的格式与架构，可从运行记录的 Artifacts 下载独立包。交叉编译和压缩包检查验证打包，原生冒烟另行验证实际运行行为。

CI 在 Linux、Windows 和 macOS 运行 Go 检查。Compose 门禁在 Linux amd64 与 arm64 构建镜像并验证数据持久化。amd64 任务还验证浏览器转换与 DOCX、XLSX、PPTX 的实际编辑保存，覆盖自定义端口和 HTTPS 来源。 [检查与持续集成](DEVELOPMENT.zh-CN.md#检查与持续集成)

使用 Python 3 在本地打包并检查 Compose 部署包。

```sh
python3 scripts/release.py stack v0.0.0-dev docker.io/maretu01/godocs:v0.0.0-dev artifacts
python3 -m zipfile -e artifacts/godocs-v0.0.0-dev-compose.zip artifacts/compose
docker compose -f artifacts/compose/compose.yaml config --quiet
```

## Docker Hub 设置

所有者授权发布时，在 GitHub 仓库 **Settings → Secrets and variables → Actions** 设置以下值。

| 类型 | 名称 | 用途 |
| --- | --- | --- |
| Secret | `DOCKERHUB_USERNAME` | Docker Hub 账户 |
| Secret | `DOCKERHUB_TOKEN` | 有推送权限的 Docker Hub 令牌 |
| Variable | `DOCKERHUB_REPOSITORY` | 可选 `namespace/name`，默认使用 Docker Hub 用户名和 GitHub 仓库名并转为小写 |
| Variable | `DOCKERHUB_DISTRIBUTION_APPROVED` | 所有者完成对应源码和声明审查后设为 `true` |

[许可审查](LICENSES.zh-CN.md#发布前审查)

## 发布版本

1. 完成本地检查并取得所有者授权后，推送未使用的、带 `v` 前缀的 SemVer 标签，指向 `main` 历史中的提交。重试时选择既有标签，手动启用 `publish` 运行。
2. Docker 发布需通过 CI 和独立包构建。工作流发布带 SBOM 和来源证明的版本清单。重试会核对现有镜像的两种架构、版本及提交标签。清单提供 `sha-<完整提交 SHA>` 别名，只有 Git 标签中最高的稳定版本会更新 `latest`。
3. 镜像发布后，工作流生成 Compose 包、校验七个压缩包，再创建或更新 Release 草稿。带连字符的预发行版本标记为预发行草稿。草稿使用仓库内置令牌创建，已发布 Release 的制品受保护。
4. 核对上传的压缩包、镜像和生成的说明后，由所有者单独授权发布 GitHub Release。 [Docker 部署](DOCKER.zh-CN.md)
