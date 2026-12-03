# 发布

[English](RELEASE.md)

## 构建和验证

在 GitHub Actions 手动运行 **Build release artifacts**，保持 `publish` 关闭。分支构建生成包含提交标识的开发 SemVer。已有的 `vMAJOR.MINOR.PATCH` 及预发布 Tag 必须指向所选提交，且该提交必须是 `origin/main` 的祖先。共享校验器接受 Docker 标签兼容的 SemVer 子集，省略构建元数据。

工作流仅构建一次嵌入式前端与 CycloneDX SBOM，再交叉编译 Windows、Linux 和 macOS 的 amd64 与 arm64 目标。Windows 使用 ZIP，Linux 和 macOS 使用 tar.gz。归档顶层目录为 `godocs-<version>-<os>-<arch>`，包含可执行文件、配置模板、中英文启动说明、MIT 许可证、第三方声明、Go 构建与依赖清单、前端 SBOM。CI 检查条目路径、权限、平台头和校验和，并在可用的原生运行器解包启动。Windows arm64 执行结构验证。下载 `verified-release-<version>` 制品后运行：

```sh
python3 scripts/release.py verify "$VERSION" artifacts
sha256sum -c SHA256SUMS
```

Python 命令在源码目录运行，最后一个参数是下载的制品目录。SHA 命令在制品目录运行。macOS 可使用 `shasum -a 256 -c SHA256SUMS`。Windows 使用 `Get-FileHash -Algorithm SHA256` 与清单比对。从可信来源下载清单。

## 授权发布

推送经仓库所有者授权、属于 main 历史的 `vMAJOR.MINOR.PATCH` 或预发布 Tag 后自动触发发布。补发或重试已有 Tag 时，可选择该 Tag 手动运行 **Build release artifacts** 并启用 `publish`。该提交必须通过标准 CI 和真实 Office 集成。release-draft 任务重新校验制品并创建或更新 GitHub Release 草稿；独立的 docker-publish 任务无需等待归档打包，即可将 Linux amd64 和 arm64 的 Lightweight 镜像推送到 Docker Hub。镜像使用版本标签与 `sha-<commit>` 别名，附带 OCI SBOM 与 provenance。只有已获取 Tag 中数值最大的稳定 SemVer 版本才更新 `latest`，预发布版本及旧版本均不更新。PR、版本发布和手动 CI 执行 Docker 冒烟，普通 main Push 仅运行非 Docker CI 检查。GitHub Release 草稿由所有者另行审核和发布。Full 镜像公开分发需单独取得所有者授权并审核许可证。[许可证](LICENSES.zh-CN.md)

打开 GitHub 仓库的 **Settings → Secrets and variables → Actions → Secrets → New repository secret**，添加以下两项。[GitHub Actions Secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)

| 仓库 Secret | 值 |
| --- | --- |
| `DOCKERHUB_USERNAME` | 有权向目标镜像仓库推送的 Docker Hub 用户名 |
| `DOCKERHUB_TOKEN` | 对目标仓库有读取和写入权限的 Docker Hub 个人访问令牌 |

GoDocs 默认推送到 `docker.io/<Docker Hub 用户名>/godocs:<版本>`。如需使用组织命名空间或其他镜像名，在 Actions 的 **Variables** 标签添加可选仓库变量 `DOCKERHUB_REPOSITORY`，值填写 `命名空间/仓库名`。令牌须有权向该仓库推送。[Docker Hub 个人访问令牌](https://docs.docker.com/security/access-tokens/personal-access-tokens/)

检测到同版本 GitHub Release 已公开时，禁止更新草稿，但不阻止独立的 Docker 任务。镜像推送失败时，即使草稿创建成功，工作流仍失败。解决原因后可对同一 Tag 重试。草稿制品可更新，已有版本镜像则逐架构核对提交与版本元数据，完全匹配时复用。版本镜像冲突或状态无法确认时，工作流失败，由所有者检查。Docker 发布串行执行，从版本镜像清单更新别名，重试也会更新别名；多个版本共用同一提交时，SHA 别名可指向最近一次发布的版本。公开草稿前确认制品校验清单、镜像架构和证明。[发布工作流](../.github/workflows/release.yml)

## 浏览器资源来源

默认前端构建嵌入 Pandoc、LibreOffice、OCR 模型和 Core，以及 PDF.js Worker 和配套资源。构建时校验锁定的 LibreOffice 文件与 Pandoc 二进制的 SHA-256。六种可执行文件共用同一份前端资源，两种容器镜像也共用前端构建。浏览器按需从 GoDocs 同源加载引擎，并按版本路径缓存。前端 SBOM 列出生产 npm 依赖与锁定的 LibreOffice 构建，发行归档包含浏览器引擎的许可证正文和源码出处。[许可证](LICENSES.zh-CN.md)
