# 发布与验证

[English](RELEASE.md)

GoDocs 在 Docker Hub 发布一个同时支持 linux/amd64 和 linux/arm64 的镜像。GitHub Release 草稿包含固定镜像版本的 Compose 部署包和 SHA-256 校验文件。应用栈从上游 Docker Hub 拉取固定版本的 ONLYOFFICE 镜像。原生 Go 程序用于开发与测试。

## 构建与验证

可复用的 CI 在 Linux、Windows、macOS 运行后端测试，运行内置资源的浏览器回归和依赖检查，在两种 Linux 架构构建镜像并验证临时 Compose 项目。amd64 任务还在默认地址和自定义端口运行合成 DOCX、XLSX、PPTX 的浏览器编辑保存测试。可在分支上手动运行发布工作流，执行验证而不发布。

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

工作流验证版本与提交，向 Docker Hub 推送带 SBOM 和来源证明的版本清单。重试会检查各架构标签的镜像版本和源提交，并更新 Git SHA 和符合条件的稳定别名。验证部署包与镜像后，再单独授权发布 GitHub Release 草稿。[许可证审查](LICENSES.zh-CN.md) · [部署](DOCKER.zh-CN.md)
