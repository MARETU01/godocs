# 配置

[English](CONFIGURATION.md)

应用依次加载内置默认值、YAML、`GODOCS_*` 环境变量。默认从工作目录读取 `config/config.yaml`，文件缺失时使用内置值。`-config /path/to/settings.yaml` 可指定必须存在的文件。改动 YAML 后需重启，改动 Compose 环境或挂载后需重新创建容器。

**设置**页将主题、界面语言和默认转换引擎偏好保存到当前浏览器。展开**引擎状态**可查看可用性和已知版本。

| YAML | `GODOCS_` 环境变量后缀 | 默认值或说明 |
| --- | --- | --- |
| `host`, `port` | `HOST`, `PORT` | 原生开发程序为 `127.0.0.1:9816`，容器监听 `0.0.0.0:9816` |
| `data_dir`, `log_level` | `DATA_DIR`, `LOG_LEVEL` | `data`、`info`。容器数据持久化路径为 `/app/data` |
| `max_upload_mib` | `MAX_UPLOAD_MIB` | 64，范围 1–256 |
| `workers`, `queue_size` | `WORKERS`, `QUEUE_SIZE` | 2 和 50，范围 1–8 和 1–200 |
| `task_timeout_seconds`, `result_hours` | `TASK_TIMEOUT_SECONDS`, `RESULT_HOURS` | 180 秒、48 小时 |
| `keep_versions` | `KEEP_VERSIONS` | 每个文档 30 个版本，范围 2–500 |
| `password` | `PASSWORD` | 默认关闭，远程访问应设置强密码 |
| `public_origin` | `PUBLIC_ORIGIN` | 浏览器完整 Origin，HTTPS 反代时使用 |
| `trusted_proxies` | `TRUSTED_PROXIES` | 默认空。可填逗号分隔的直接相连的可信 IP 或 CIDR |
| `tls_cert`, `tls_key`, `http3` | `TLS_CERT`, `TLS_KEY`, `HTTP3` | PEM 文件路径。HTTP/3 绑定同端口 UDP |
| `open_browser` | `OPEN_BROWSER` | 内嵌前端的版本默认开启。Docker 镜像设置 `GODOCS_OPEN_BROWSER=false`。 |
| `auto_engines` | `AUTO_ENGINES` | 默认关闭。开启后在 `PATH` 中自动查找未配置的 CLI 引擎。 |
| `libreoffice`, `pandoc` | `LIBREOFFICE`, `PANDOC` | 可执行文件名或绝对路径 |
| `pdftotext`, `pdftoppm`, `tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | 可执行文件名或绝对路径 |
| `ocr_languages` | `OCR_LANGUAGES` | 已配置的服务端 OCR 默认使用 `eng`，多个语言代码以 `+` 分隔 |

Compose 使用 `GODOCS_BIND_ADDRESS`（127.0.0.1）和 `GODOCS_HOST_PORT`（9816）发布宿主机端口。容器监听由 `GODOCS_HOST` 和 `GODOCS_PORT` 管理，这两个环境变量覆盖挂载 YAML。`GODOCS_DATA_MOUNT` 挂载持久数据，`TZ` 默认是 `UTC`。容器日志默认 JSON 格式，每 10 MiB 轮转，保留 3 个文件。需要 CLI 转换时，在自定义镜像安装相应程序，再配置程序路径或启用自动发现。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

浏览器编辑器使用同源资源，并遵循上传上限配置。远程访问时，将 `public_origin` 设为浏览器访问的 HTTPS 地址，或仅信任直连反向代理。[编辑器指南](EDITORS.zh-CN.md)

数据卷需支持硬链接和排他锁，临时目录在数据卷下的 `temp`。文本编辑上限 4 MiB，转换任务最多 16 个输入，合计输入和输出各限 256 MiB。Linux CLI 需 seccomp 和 Landlock ABI 3 或更新版本。Windows 可指定包括 `soffice.com` 在内的 CLI 路径并使用 Job Object 资源限制，开发部署的网络和文件系统隔离由运行环境提供。

浏览器 Pandoc、LibreOffice 与 OCR 支持本机运行，浏览器引擎资源和中英文 OCR 模型独立于 CLI 配置。[格式支持](FORMATS.zh-CN.md)

## 启动时打开浏览器

独立可执行文件会在 HTTP 或 HTTPS 就绪后打开系统默认浏览器。配置了 `public_origin` 时打开该地址，否则使用配置的协议、主机和端口。通配监听地址会换成本机回环地址。Linux 桌面支持 X11 和 Wayland 会话。

单次运行可加 `-open` 开启，或加 `-open=false` 关闭。命令行参数优先于 YAML 和 `GODOCS_OPEN_BROWSER`。已有配置中的 `open_browser: false` 仍会关闭自动打开。
