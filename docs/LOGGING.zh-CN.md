# 日志

[English](LOGGING.md)

GoDocs 将结构化 JSON 写入 stderr。通过 `log_level` 或 `GODOCS_LOG_LEVEL` 设置 `debug`、`info`、`warn` 或 `error`，默认 `info`。`debug` 记录请求方法、路由模板、状态、耗时和请求 ID。报告 API 错误时，可用响应的 `X-Request-ID` 对照日志中的 `request_id`。容器健康检查失败时，可查看启动与生命周期事件。

使用 Compose 时执行 `docker compose logs --tail 100 godocs`。服务采用 Docker 的 `json-file` 驱动，每个容器保留三个最多 10 MiB 的日志文件。随附 Office 代理关闭访问日志，仅输出 Nginx 严重错误。检查自定义代理与采集规则，避免记录带签名的路径或查询参数。公开日志、跟踪和 Issue 应移除文档内容、密码、Cookie、JWT、签名 URL、个人信息以及未经处理的引擎输出。[安全与隐私](SECURITY.zh-CN.md)
