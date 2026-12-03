# 配置

[English](CONFIGURATION.md)

默认读取工作目录的 `config/config.yaml`。默认文件缺失时使用内置配置。`-config` 指定自定义文件。所有 `GODOCS_` 环境变量覆盖同名配置，字符串变量可用空值关闭。

| 配置项 | 环境变量后缀 | 默认值与说明 |
| --- | --- | --- |
| `host` / `port` | `HOST` / `PORT` | `127.0.0.1` / `9816` |
| `data_dir` / `log_level` | `DATA_DIR` / `LOG_LEVEL` | `data` / `info` |
| `max_upload_mib` | `MAX_UPLOAD_MIB` | 64，范围 1–256 |
| `workers` / `queue_size` | `WORKERS` / `QUEUE_SIZE` | 2 / 50，范围 1–8 / 1–200 |
| `task_timeout_seconds` / `result_hours` | `TASK_TIMEOUT_SECONDS` / `RESULT_HOURS` | 180 秒 / 48 小时 |
| `keep_versions` | `KEEP_VERSIONS` | 每个文档 30 个版本，范围 2–500 |
| `password` / `public_origin` | `PASSWORD` / `PUBLIC_ORIGIN` | 共享部署配置密码，HTTPS 反代配置浏览器使用的源 |
| `tls_cert` / `tls_key` / `http3` | `TLS_CERT` / `TLS_KEY` / `HTTP3` | PEM 证书和密钥。启用 HTTP/3 时同时绑定同端口 UDP。 |
| `open_browser` / `auto_engines` | `OPEN_BROWSER` / `AUTO_ENGINES` | 默认关闭。前者用于嵌入式构建，后者从 PATH 自动查找 CLI。 |
| `libreoffice` / `pandoc` | `LIBREOFFICE` / `PANDOC` | 可执行文件名或绝对路径 |
| `pdftotext` / `pdftoppm` / `tesseract` | `PDFTOTEXT` / `PDFTOPPM` / `TESSERACT` | 可执行文件名或绝对路径 |
| `ocr_languages` | `OCR_LANGUAGES` | `eng`。以 `+` 分隔可用语言，如 `eng+chi_sim`。 |
| `onlyoffice_url` / `onlyoffice_internal_url` | `ONLYOFFICE_URL` / `ONLYOFFICE_INTERNAL_URL` | 浏览器和后端使用的 Docs 源 |
| `onlyoffice_callback_base` / `onlyoffice_secret` | `ONLYOFFICE_CALLBACK_BASE` / `ONLYOFFICE_SECRET` | Docs 能访问的 GoDocs 源，及至少 32 字节的独立密钥 |

数据盘需要支持硬链接和独占锁。临时任务目录固定在数据盘内，文本编辑上限 4 MiB，每任务最多 16 个源文件，输入总量与输出上限各为 256 MiB。中文导出依赖引擎环境的字体。自定义 OCR 词库可通过 `TESSDATA_PREFIX` 指向可信的绝对路径。

Linux CLI 使用 amd64 或 arm64、Landlock ABI 3 以上和 seccomp。Windows 可配置 `soffice.com` 等明确的执行路径。Windows 和 macOS 的原生 CLI 进程隔离由部署环境提供。

## 部署优先级

从解包目录启动原生归档。显式指定的 `-config` 必须存在。Compose 插值选择镜像与端口映射，只有传入容器的设置影响应用。其他设置使用只读 YAML。由反向代理终止 TLS 时，将 `public_origin` 设为浏览器可见的 HTTPS Origin，并限制上游访问。应用直接启用 HTTP/3 需要 TLS，UDP 和 TCP 使用同一端口。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

## 浏览器引擎

设备内处理无需新增 YAML 配置。引擎偏好保存在浏览器，每次转换均可覆盖。随包提供的两个 OCR 模型独立于服务器的 `OCR_LANGUAGES` 和 `TESSDATA_PREFIX`。可选 Pandoc 适配器通过构建环境变量 `GODOCS_EXPERIMENTAL_PANDOC=1` 启用。[开发](DEVELOPMENT.zh-CN.md)
