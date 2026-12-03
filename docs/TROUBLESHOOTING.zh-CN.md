# 故障排查

[English](TROUBLESHOOTING.md)

| 现象 | 排查方法 |
| --- | --- |
| 健康检查正常但页面 404 | 生成前端后使用 `embedweb` 构建，或启动 Vite 开发服务。 |
| 引擎不可用 | 检查路径、执行 `--version` 并重启 GoDocs。Linux 额外检查 Landlock 与 seccomp。 |
| 数据目录被锁定 | 停止另一个实例或使用不同的数据目录，保留锁文件。 |
| HTTPS 反向代理后无法登录 | `GODOCS_PUBLIC_ORIGIN` 要与浏览器访问的协议和主机一致。 |
| Office 不可用 | 从 GoDocs 网络访问内部 Docs 的 `/healthcheck`。 |
| Office 能打开但不能保存 | 检查三组源、WebSocket 代理、Docs 到 GoDocs 回调的网络和签名密钥。 |
| PDF 转 Word 找不到文本 | 扫描件需要 Tesseract 与 Poppler 栅格化，也可以使用专用 OCR。 |
| 中文导出乱码 | 在转换环境安装 CJK 字体，应用镜像自带字体。OCR 还需安装选定的语言模型。 |
| PDF 有密码 | 使用已知密码解锁后打开结果。 |
| 文件夹只上传了一部分 | 各文件独立上传，请在任务中心查看失败项并重试。 |

## 容器排查

先查看 `docker compose ps` 和 `docker compose logs --tail 100 godocs`。确认 `GODOCS_PORT` 与容器映射一致。应用直接终止 TLS 时检查 SAN 以及文件读取权限。确认配置挂载源、ONLYOFFICE 服务状态和私有密钥卷。如果 HTTPS 代理后的 Office 拒绝连接，请检查 Host 与 WebSocket 转发。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

## 设备内处理排查

如果设置显示资源缺失，检查同源 `/assets/` 的 HEAD 响应和 WASM MIME 类型，并确认反向代理提供当前二进制对应的资源。设备任务限制体积、页数和像素，可拆分大文件，或选择可用的服务器引擎。刷新或关闭标签页会中断任务。原输入版本仍保留时可重试，结果应在本地 URL 到期前下载。
