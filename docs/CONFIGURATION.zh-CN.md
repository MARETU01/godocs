# 配置

[English](CONFIGURATION.md)

应用依次加载内置默认值、YAML、`GODOCS_*` 环境变量。默认从工作目录读取 [`config/config.yaml`](../config/config.yaml)，文件缺失时使用内置值。`-config /path/to/settings.yaml` 可指定必须存在的文件。相对数据目录和 TLS 路径均从进程工作目录解析。改动 YAML 后需重启，改动 Compose 环境或挂载后需重新创建容器。

模板分为 `server`、`auth`、`storage`、`tasks`、`logging` 和 `engines`。已有的平铺 YAML 仍可直接使用。同一设置同时使用两种写法时，分组键优先，例如 `server.open_browser` 优先于顶层 `open_browser`。

**设置**页将主题、界面语言和默认转换引擎偏好保存到当前浏览器。展开**引擎状态**可查看可用性和已知版本。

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

Compose 使用 `GODOCS_BIND_ADDRESS`（127.0.0.1）和 `GODOCS_HOST_PORT`（9816）发布宿主机端口。容器监听由 `GODOCS_HOST` 和 `GODOCS_PORT` 管理，这两个环境变量覆盖挂载 YAML。`GODOCS_DATA_MOUNT` 挂载持久数据，`TZ` 默认是 `UTC`。容器日志默认 JSON 格式，每 10 MiB 轮转，保留 3 个文件。需要 CLI 转换时，在自定义镜像安装相应程序，再配置程序路径或启用自动发现。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

浏览器编辑器使用同源资源，并遵循上传上限配置。远程访问时，将 `server.public_origin` 设为浏览器访问的 HTTPS 地址，或在 `auth.trusted_proxies` 中配置直连反向代理。[编辑器指南](EDITORS.zh-CN.md)

数据卷需支持硬链接和排他锁，临时目录在数据卷下的 `temp`。文本编辑上限 4 MiB，转换任务最多 16 个输入，合计输入和输出各限 256 MiB。Linux CLI 需 seccomp 和 Landlock ABI 3 或更新版本。Windows 可指定包括 `soffice.com` 在内的 CLI 路径并使用 Job Object 资源限制，开发部署的网络和文件系统隔离由运行环境提供。

浏览器 Pandoc、LibreOffice 与 OCR 支持本机运行，浏览器引擎资源和中英文 OCR 模型独立于 CLI 配置。[格式支持](FORMATS.zh-CN.md)

## 启动时打开浏览器

独立可执行文件会在 HTTP 或 HTTPS 就绪后打开系统默认浏览器。配置了 `server.public_origin` 时打开该地址，否则使用配置的协议、主机和端口。通配监听地址会换成本机回环地址。Linux 桌面支持 X11 和 Wayland 会话。

将 `server.open_browser` 设为 `false` 可关闭自动打开。单次运行可加 `-open` 开启，或加 `-open=false` 关闭。命令行参数优先于 YAML 和 `GODOCS_OPEN_BROWSER`。
