# 日志

[English](LOGGING.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 配置

GoDocs 通过 Go 的 JSON 日志处理器向标准错误输出结构化运行日志。运行日志初始化前的启动错误可能以纯文本输出。用 `logging.level` 或 `GODOCS_LOG_LEVEL` 设置级别，接受 `debug`、`info`、`warn` 和 `error`，默认为 `info`。修正启动配置后需要重启进程。

调试级别的请求记录包含 `method`、`route`、`status`、`duration` 和 `request_id`。路由使用 `/api/v1/documents/:id` 一类的模板。请求失败日志包含错误类型和请求 ID。启动日志记录监听地址、前端嵌入状态及 HTTP/3 状态。浏览器启动失败时记录警告，服务继续运行。

## 排错步骤

1. 记下失败 API 请求的状态码、公开错误码和 `X-Request-ID`。
2. 在同一实例的日志中用 `request_id` 查找对应记录。如果需要请求日志，可以临时开启调试级别。
3. 若服务无法启动，应先查看配置、监听端口、证书或数据目录锁。浏览器引擎失败时，查看界面中的引擎状态与浏览器网络请求。
4. 分享日志或追踪文件前，清除文档内容、私有路径与地址、密码、Cookie、JWT 和签名值。公开报告使用合成文档。引擎原始输出可能含文件名和文档文字。

常见症状见[故障排查](TROUBLESHOOTING.zh-CN.md)，浏览器和服务器的数据边界见[安全](SECURITY.zh-CN.md)。

## Docker 与直接运行

```sh
docker compose logs -f --tail 100 godocs
docker logs -f --tail 100 godocs
```

第一条命令用于 Compose 项目，第二条用于通过 `docker run` 启动的名为 `godocs` 的容器。Compose 使用 Docker 的 `json-file` 驱动，每个容器最多保留三个日志文件，每个不超过 10 MiB。独立部署由进程管理器或日志收集器设置保留策略。请限制捕获的标准错误和浏览器追踪文件的访问权限。
