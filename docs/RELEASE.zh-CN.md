# 发布与验证

[English](RELEASE.md)

GoDocs 在 Docker Hub 发布支持 Linux amd64 和 arm64 的镜像。GitHub Release 草稿包含六个独立可执行文件包、固定镜像版本的 Compose 部署包和统一的 `SHA256SUMS.txt`。

| 系统 | 架构 | 压缩包名称后缀 |
| --- | --- | --- |
| Windows | amd64、arm64 | `windows-<arch>.zip` |
| Linux | amd64、arm64 | `linux-<arch>.tar.gz` |
| macOS | amd64（Intel）、arm64（Apple 芯片） | `darwin-<arch>.tar.gz` |

每个压缩包包含内嵌可执行文件、配置模板和许可声明。解压后进入目录，运行 `./godocs`。Windows 使用 `.\godocs.exe`。可执行文件内置浏览器 Office 编辑器。可用 `SHA256SUMS.txt` 中对应的条目核对下载文件。

## 构建与验证

可复用的 CI 在 Linux、Windows、macOS 运行后端测试，运行内置资源的浏览器回归和依赖检查，在两种 Linux 架构构建镜像并验证临时 Compose 项目。amd64 任务还在默认地址和自定义端口运行合成 DOCX、XLSX、PPTX 的浏览器编辑保存测试。六个发布构建复用验证过的前端资源，并在打包前校验可执行文件的平台。在分支上手动运行发布工作流并关闭 `publish`，即可在工作流的 Artifacts 中下载六个包。

使用 Python 3 在本地打包并检查部署配置。

~~~sh
python3 scripts/release.py stack v0.0.0-dev docker.io/maretu01/godocs:v0.0.0-dev artifacts
unzip -d artifacts/compose artifacts/godocs-v0.0.0-dev-compose.zip
docker compose -f artifacts/compose/compose.yaml config --quiet
~~~

## 发布

版本标签使用指向 main 提交的 SemVer。经授权推送标签，或手动选择已有标签并启用发布，才会触发发布检查。在 GitHub 仓库 **Settings → Secrets and variables → Actions** 设置以下内容。

| 类型 | 名称 | 用途 |
| --- | --- | --- |
| Secret | `DOCKERHUB_USERNAME` | Docker Hub 账户 |
| Secret | `DOCKERHUB_TOKEN` | 有推送权限的 Docker Hub 访问令牌 |
| Variable | `DOCKERHUB_REPOSITORY` | 可选，格式为 `namespace/name` |
| Variable | `DOCKERHUB_DISTRIBUTION_APPROVED` | 仓库所有者完成镜像的对应源码和声明审查后设为 `true` |

工作流验证版本与提交，向 Docker Hub 推送带 SBOM 和来源证明的版本清单。重试会检查各架构标签的镜像版本和源提交，并更新 Git SHA 和符合条件的稳定别名。草稿要求六个可执行文件包和 Compose 部署包齐全。验证压缩包与镜像后，再单独授权发布 GitHub Release 草稿。[许可证审查](LICENSES.zh-CN.md) · [部署](DOCKER.zh-CN.md)
