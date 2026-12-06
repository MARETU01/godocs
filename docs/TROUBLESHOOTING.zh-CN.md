# 故障排查

[English](TROUBLESHOOTING.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 健康检查正常但页面 404 | 生成前端后使用 `embedweb` 构建，或启动 Vite 开发服务。 |
| 引擎不可用 | 检查路径、执行 `--version` 并重启 GoDocs。Linux 额外检查 Landlock 与 seccomp。 |
| 数据目录被锁定 | 停止另一个实例或使用不同的数据目录，保留锁文件。 |
| HTTPS 反向代理后无法登录 | `GODOCS_PUBLIC_ORIGIN` 要与浏览器访问的协议和主机一致。 |
| Office 不可用 | 用 localhost 或 HTTPS 访问。检查编辑页及资源的 COOP、COEP 响应头，以及浏览器是否支持共享 WebAssembly 内存。 |
| Office 能打开但不能保存 | 版本变化时先下载未保存副本再重开。其他失败请查看上传上限与浏览器网络响应。 |
| PDF 转 Word 找不到文本 | 在支持的浏览器使用 PDF 转 Word 的 OCR 或运行专用 OCR。服务器扫描件转换需要配置 Poppler 和 Tesseract。 |
| 中文导出乱码 | 浏览器 Office 编辑与 PPTX 导出使用内置 CJK 回退字体。使用自定义 CLI 时，在其运行环境安装所需字体和 OCR 模型。 |
| PDF 有密码 | 使用已知密码解锁后打开结果。 |
| 文件夹只上传了一部分 | 各文件独立上传，请在任务中心查看失败项并重试。 |

## 容器排查

先查看 `docker compose ps` 和 `docker compose logs --tail 100 godocs`。确认 `GODOCS_PORT` 与容器映射一致。应用直接终止 TLS 时检查 SAN 以及文件读取权限。检查配置挂载、代理 Host 与 Office 编辑器的隔离响应头。[Docker](DOCKER.zh-CN.md) · [日志](LOGGING.zh-CN.md)

## 设备内处理排查

如果设置显示资源缺失，检查同源 `/assets/` 的 HEAD 响应和 WASM MIME 类型，并确认反向代理提供当前二进制对应的资源。设备任务限制体积、页数和像素，可拆分大文件，或选择可用的服务器引擎。刷新或关闭标签页会中断任务。原输入版本仍保留时可重试，结果应在本地 URL 到期前下载。
