# 编辑器集成

[English](EDITORS.md)

点击 DOCX、XLSX、PPTX 文件会打开 ONLYOFFICE 只读预览。选择**编辑**才开启可写会话。PDF 先在 PDF.js 中打开，可按需切换到 Office 编辑器。Markdown 和纯文本用 CodeMirror。可新建空白的 DOCX、XLSX、PPTX、Markdown 和纯文本。[格式支持](FORMATS.zh-CN.md)

默认应用栈自动启动 Docs，并通过 `/office/` 为浏览器提供资源与编辑连接。编辑会话绑定 GoDocs 的一个版本，源文件地址和保存回调地址的签名各自限定用途，编辑器配置的 JWT 有有效期。内部监听只接受源文件与保存回调路径。Docs 出站配置仅放行这两个路径前缀。[ONLYOFFICE 代理说明](https://helpcenter.onlyoffice.com/docs/configuration/community/docker/proxy) · [回调 API](https://api.onlyoffice.com/docs/docs-api/usage-api/callback-handler)

使用 Office 工具栏的**保存**发起强制保存。离开编辑器时，Office 也可以发出最终保存请求。界面先显示修改已同步到 Docs，收到有效回调并发布版本后才提示 GoDocs 已保存。工作台下载的是最新已保存版本。多标签页或历史恢复引发冲突时，保留较新的已提交版本。发生冲突时先保持编辑器打开，必要时通过 Office 导出副本，再重新打开文档。可在历史中下载和恢复之前的版本。

Docs 暂不可用且有可用的 LibreOffice 提供程序时，GoDocs 会尝试自动生成只读 PDF。可以从同一页面重试 Office 编辑器。降级预览作为单独产物保存，原件不受影响。文本、PDF.js 及无关转换仍可独立运行。

## 运行真实保存测试

在无工作区密码的临时 Compose 项目中启动完整默认栈，安装 Playwright Chromium。测试上传合成的 Word、表格、幻灯片，打开只读模式，再编辑、下载、检查 OOXML 并重新打开最新版本。

~~~sh
GODOCS_E2E_BASE_URL=http://localhost:9816 npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
~~~

自管外部 Docs 时，需要配置浏览器 Origin、内部服务 Origin、可信回调 Origin 与共享 JWT 密钥，保存件仍从固定内部 Origin 获取。正式栈直接拉取官方社区镜像，并发量、品牌及商业使用遵循上游许可和版本约束。[配置](CONFIGURATION.zh-CN.md) · [许可证](LICENSES.zh-CN.md)
