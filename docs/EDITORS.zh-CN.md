# 编辑器集成

[English](EDITORS.md)

文本编辑使用 ETag 校验，响应丢失时重复提交相同内容可取得已发布版本。浏览器保存尚未提交的草稿，可恢复同版本草稿或下载旧草稿。保存按钮和 Ctrl/Cmd+S 都可提交。

ONLYOFFICE Docs 单独部署。配置浏览器访问的 Docs 源 `GODOCS_ONLYOFFICE_URL`、后端访问的内部 Docs 源 `GODOCS_ONLYOFFICE_INTERNAL_URL`、Docs 能访问的 GoDocs 源 `GODOCS_ONLYOFFICE_CALLBACK_BASE`，以及共享 JWT 密钥 `GODOCS_ONLYOFFICE_SECRET`。

文档键对应会话和初始版本。文件读取和回调令牌用途分离，八小时到期。Docs 使用共享密钥签名回调，支持 Authorization Bearer 或请求体令牌。GoDocs 校验签名中的文档键、状态和地址，只从内部 Docs 源的缓存目录拉取结果，并拒绝重定向。保存回调检查版本与会话内的重复收据。过期、迟到和冲突的写入会被拒绝。离开编辑器前请使用 Office 的保存按钮。

共享 HTTPS 部署时，浏览器访问的两个源均需提供可信证书。Compose 通过隔离的 Office 网络允许 Docs 请求 GoDocs 的私网地址。并发连接、PDF 编辑和其他编辑能力需按所用 Doc Server 版本和授权确认。[回调协议](https://api.onlyoffice.com/docs/docs-api/usage-api/callback-handler) · [JWT 头协议](https://api.onlyoffice.com/docs/docs-api/additional-api/signature/request/token-in-header)

要重跑 Word 保存测试，可用无站点密码的临时工作区启动 Office profile，安装 Playwright Chromium 和 Python 3 后运行 `GODOCS_E2E_BASE_URL=http://127.0.0.1:9816 npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off`。测试会上传、编辑并下载一个合成 DOCX。

Compose 使用独立的 `.env.office.example`，设置唯一且至少 32 字节的共享密钥。真实集成固定 Docs 10.0.0 并使用合成 Word 文档。独立核查版本授权与镜像架构支持。[Docker profile](DOCKER.zh-CN.md#office-profile) · [许可证](LICENSES.zh-CN.md)
