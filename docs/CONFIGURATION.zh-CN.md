# 配置

[English](CONFIGURATION.md)

应用依次加载内置默认值、YAML、`GODOCS_*` 环境变量。默认从工作目录读取 `config/config.yaml`，文件缺失时使用内置值。`-config /path/to/settings.yaml` 可指定必须存在的文件。改动 YAML 后需重启，改动 Compose 环境或挂载后需重新创建容器。设置页显示内部监听端口、任务限制和认证状态。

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
| `open_browser`, `auto_engines` | `OPEN_BROWSER`, `AUTO_ENGINES` | 默认关闭自动打开浏览器。镜像启用 CLI 自动发现 |
| `libreoffice`, `pandoc` | `LIBREOFFICE`, `PANDOC` | 可执行文件名或绝对路径 |
| `pdftotext`, `pdftoppm`, `tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | 可执行文件名或绝对路径 |
| `ocr_languages` | `OCR_LANGUAGES` | 原生程序为 `eng`，镜像为 `eng+chi_sim`，多个模型以 `+` 分隔 |
| `office_timeout_seconds` | `OFFICE_TIMEOUT_SECONDS` | Office 保存件下载超时 40 秒，范围 5–180 |
| `onlyoffice_secret_file`, `onlyoffice_secret` | `ONLYOFFICE_SECRET_FILE`, `ONLYOFFICE_SECRET` | 可选外部密钥文件或旧密钥，二选一。托管部署首次启动时导入，后续启动检查一致性 |
| `onlyoffice_internal_url`, `onlyoffice_callback_base` | `ONLYOFFICE_INTERNAL_URL`, `ONLYOFFICE_CALLBACK_BASE` | 默认使用内部服务发现。修改回调地址需配合对应的 Office 出站限制 |
| `onlyoffice_url` | `ONLYOFFICE_URL` | 自管外部 Office 的浏览器 Origin |

Compose 使用 `GODOCS_BIND_ADDRESS`（127.0.0.1）和 `GODOCS_HOST_PORT`（9816）发布宿主机端口。容器监听由 `GODOCS_HOST` 和 `GODOCS_PORT` 管理，这两个环境变量覆盖挂载 YAML。`GODOCS_DATA_MOUNT` 挂载持久数据，`TZ` 默认是 `UTC`。容器日志默认 JSON 格式，每 10 MiB 轮转，保留 3 个文件。自定义配置文件可设置 `auto_engines: true` 和 `ocr_languages: eng+chi_sim` 使用镜像自带的 CLI 和模型。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

托管栈自动管理回调监听、密钥路径和代理路由。导入的私有密钥文件权限应为 `0600`，内容为 32–1024 字节的可打印 ASCII，避开空白、单引号和反斜杠。远程访问可使用与浏览器地址一致的 `public_origin`，或仅信任直连反向代理的转发头。

数据卷需支持硬链接和排他锁，临时目录在数据卷下的 `temp`。文本编辑上限 4 MiB，转换任务最多 16 个输入，合计输入和输出各限 256 MiB。Linux CLI 需 seccomp 和 Landlock ABI 3 或更新版本。Windows 可指定包括 `soffice.com` 在内的 CLI 路径并使用 Job Object 资源限制，开发部署的网络和文件系统隔离由运行环境提供。

浏览器 Pandoc、LibreOffice 与 OCR 支持本机运行，浏览器引擎资源和中英文 OCR 模型独立于 CLI 配置。[格式支持](FORMATS.zh-CN.md)
