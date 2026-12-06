# 服务与数据目录配置

[English](CONFIGURATION.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

独立程序默认监听 <http://127.0.0.1:9816>。Docker 在容器内监听，Compose 将端口发布在宿主机回环地址。 [Docker 部署](DOCKER.zh-CN.md)

## 局域网与公网访问

需要局域网访问时，可用 `server.host` 让独立程序监听局域网地址，或用 `GODOCS_BIND_ADDRESS` 更改 Compose 的宿主机映射。请设置强工作区密码，远程访问使用 HTTPS。将 `server.public_origin` 设为浏览器实际访问的 Origin，填写非默认端口，省略路径和凭据。 [HTTPS 配置](DOCKER.zh-CN.md#使用-https) · [安全](SECURITY.zh-CN.md)

## 启动时打开浏览器

内嵌前端的版本可在监听器就绪后打开默认浏览器。已配置 `server.public_origin` 时使用该地址，否则根据监听协议、主机和端口生成地址，并把通配主机替换为回环地址。Linux 需要可用的 X11、Wayland 等桌面环境。Docker 镜像通过 `GODOCS_OPEN_BROWSER=false` 关闭自动打开。

将 `server.open_browser` 设为 `false` 可关闭自动打开。单次运行可加 `-open` 或 `-open=false`，覆盖 YAML 和 `GODOCS_OPEN_BROWSER`。

## 访问口令

通过 `auth.password` 或 `GODOCS_PASSWORD` 为工作区启用登录。会话保存在内存中，进程重启后需重新登录。解锁的访问者共用文档和处理结果，使用 HTTPS 保护代理转发与 Cookie 的传输。

依赖转发头的部署只应在 `auth.trusted_proxies` 中填写直连代理的 IP 或 CIDR。YAML 每项填写一个地址或 CIDR，代理须覆盖入站的转发主机及协议头。 [来源与 Cookie](SECURITY.zh-CN.md)

## 配置文件

GoDocs 从进程工作目录读取 [`config/config.yaml`](../config/config.yaml)。默认文件不存在时使用内置值。可用 `-config /path/to/settings.yaml` 选择另一个必须存在的文件。未知字段和无效 YAML 会被拒绝。GoDocs 读取进程环境变量，Compose 可另外从 `.env` 读取插值变量。

字段优先级为**环境变量 > YAML > 内置默认值**。同一个设置同时存在分组键和平铺键时，以分组键为准。例如 `server.open_browser` 优先于顶层 `open_browser`。数据目录和 TLS 的相对路径均从进程工作目录解析。修改 YAML 或环境后重启 GoDocs，修改 Compose 挂载或容器环境后重新创建容器。

## 数据目录

`storage.data_dir` 默认为 `data`。镜像的工作目录是 `/app`，Compose 将数据卷挂载到 `/app/data`。整个数据目录应位于同一个支持硬链接和排他锁的文件系统。目录包含 `.lock`、`documents/` 下的文档目录、`versions/` 中的不可变版本、`jobs/` 中的任务记录和固定输入、`results/` 中的任务结果，以及 `temp/` 中的临时文件。

备份或迁移数据目录前先停止 GoDocs。运行期间保留锁文件。同一数据目录的第二个 GoDocs 进程会因无法取得存储锁而启动失败。 [备份、升级与恢复](DOCKER.zh-CN.md#备份升级与恢复)

## 环境变量

下表的后缀均需加 `GODOCS_`。同一设置也可使用对应的 YAML 键。

| YAML | `GODOCS_` 环境变量后缀 | 默认值或说明 |
| --- | --- | --- |
| `server.host`, `server.port` | `HOST`, `PORT` | 独立可执行文件默认监听 `127.0.0.1:9816`，容器监听 `0.0.0.0:9816` |
| `server.open_browser` | `OPEN_BROWSER` | 内嵌前端的版本默认开启。Docker 镜像设置 `GODOCS_OPEN_BROWSER=false`。 |
| `server.public_origin` | `PUBLIC_ORIGIN` | 浏览器使用的完整 Origin，适用于 HTTPS 反向代理 |
| `server.tls.cert_file`, `server.tls.key_file` | `TLS_CERT`, `TLS_KEY` | 同时配置两个 PEM 文件路径即可启用 HTTPS |
| `server.http3.enabled` | `HTTP3` | 默认关闭。需要 TLS，并监听同一 UDP 端口。 |
| `auth.password` | `PASSWORD` | 默认关闭，远程访问应设置强密码 |
| `auth.trusted_proxies` | `TRUSTED_PROXIES` | 默认是空列表（`[]`）。YAML 每项填写一个直连可信代理的 IP 或 CIDR，环境变量用逗号分隔。 |
| `storage.data_dir` | `DATA_DIR` | `data`。容器数据持久化路径为 `/app/data`。 |
| `storage.max_upload_mib` | `MAX_UPLOAD_MIB` | 64，范围 1–256 |
| `storage.keep_versions` | `KEEP_VERSIONS` | 每个文档 30 个版本，范围 2–500 |
| `tasks.workers`, `tasks.queue_size` | `WORKERS`, `QUEUE_SIZE` | 2 和 50，范围 1–8 和 1–200 |
| `tasks.task_timeout_seconds`, `tasks.result_hours` | `TASK_TIMEOUT_SECONDS`, `RESULT_HOURS` | 180 秒、48 小时 |
| `logging.level` | `LOG_LEVEL` | `info` |
| `engines.auto_discover` | `AUTO_ENGINES` | 默认关闭。开启后在 `PATH` 中自动查找未配置的 CLI 引擎。 |
| `engines.libreoffice`, `engines.pandoc` | `LIBREOFFICE`, `PANDOC` | 可执行文件名或绝对路径 |
| `engines.pdftotext`, `engines.pdftoppm`, `engines.tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | 可执行文件名或绝对路径 |
| `engines.ocr_languages` | `OCR_LANGUAGES` | 已配置的服务端 OCR 默认使用 `eng`，多个语言代码以 `+` 分隔 |

Compose 的宿主机绑定地址、发布端口、数据挂载和资源变量见 [Docker 指南](DOCKER.zh-CN.md#配置端口存储及资源)。应用日志和容器日志保留规则见[日志](LOGGING.zh-CN.md)。

## 启动示例

在可执行文件所在目录运行。以下 POSIX Shell 命令指定非默认配置文件并覆盖端口。

```sh
GODOCS_PORT=9820 ./godocs -config ./config/local.yaml -open=false
```

PowerShell 对应命令如下。

```powershell
$env:GODOCS_PORT = '9820'
.\godocs.exe -config ./config/local.yaml -open=false
```

## HTTPS 与 HTTP/3

同时为 `server.tls.cert_file` 和 `server.tls.key_file` 提供进程可读取的 PEM 文件。开启 `server.http3.enabled` 后，HTTP/3 在同一端口使用 UDP。直接提供 HTTP/3 时，防火墙及 Docker 端口映射需要开放 TCP 和 UDP。若由反向代理终止 TLS，请在代理上配置 HTTPS 和所需 HTTP/3 监听。 [Docker HTTPS 配置](DOCKER.zh-CN.md#使用-https)

## 处理引擎

`engines.auto_discover` 允许 GoDocs 从 `PATH` 查找尚未配置的命令行引擎，也可填写程序名或绝对路径来明确选择。Linux CLI 需要 amd64 或 arm64、Landlock ABI 3 或更新版本和 seccomp。Windows 可指定 `soffice.com`，使用 Job Object 限制进程和内存。Windows 与 macOS 的文件系统和网络隔离由部署提供。导出需要中日韩字体时，请在转换环境中安装字体。服务器 Tesseract 如需指定模型目录，可将 `TESSDATA_PREFIX` 设为受信任目录的绝对路径。

浏览器引擎使用随包资源，无需另配 YAML。**设置**页在当前浏览器保存主题、语言和默认转换引擎偏好。展开**引擎状态**可查看可用性和已知版本，每次转换可单独选择引擎。随包 OCR 模型独立于 `GODOCS_OCR_LANGUAGES` 和 `TESSDATA_PREFIX`。 [格式和处理限制](FORMATS.zh-CN.md)
