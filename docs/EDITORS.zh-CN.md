# Office 编辑

[English](EDITORS.md)

启动 GoDocs，打开 `http://localhost:9816`，选中 DOCX、XLSX 或 PPTX 文件，再点**编辑**。默认可执行文件和容器都包含 ZetaOffice WebAssembly 编辑器。浏览器从 GoDocs 加载全部编辑资源。本机可以通过回环地址使用 HTTP，远程访问需要 HTTPS，代理须保留编辑器使用的跨源隔离响应头。[Docker 部署](DOCKER.zh-CN.md)

可以点击编辑器上方的**保存**、使用编辑器工具栏的保存命令，或按 **Ctrl+S**（macOS 为 **⌘S**）。GoDocs 校验结果并将其写入文档版本历史。每个标签页基于打开时的版本编辑。如果另一标签页先保存或恢复了一个不同的版本，GoDocs 会保留已经提交的版本，并提供**下载未保存的副本**。核对两份文件后再应用待保存的修改。

编辑器要求浏览器支持 WebAssembly 线程和将 OffscreenCanvas 转移到 Worker。真实编辑测试覆盖 Chromium。点击 DOCX 正文即可使用系统输入法，确认后的文字会写入当前光标位置或替换选区。编辑器的输入和输出上限取 64 MiB 与配置的上传上限中的较小值。引擎内置简体中文回退字体。OOXML 的版式和功能保真度取决于 LibreOffice 格式过滤器和可用字体。浏览器无法运行编辑器时，仍可通过可用的转换引擎查看 PDF 预览。PDF 文件由 PDF.js 打开，页面操作在 **PDF 工具**中提供。[格式矩阵](FORMATS.zh-CN.md)

内置 LibreOffice 浏览器引擎会先加载 GoDocs 随附的 Noto Sans CJK SC，再为 PPTX 预览进行排版。当引擎缺少原中文字体时会使用这个回退字体。配置的服务端 LibreOffice 使用宿主机安装的字体。

编辑测试默认启动内嵌前端的 GoDocs 可执行文件，编辑三个合成文档，检查保存的 OOXML，并重新打开已提交版本。测试正在运行的临时部署时，将 `GODOCS_E2E_BASE_URL` 设为该部署的访问源。

~~~sh
npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
~~~
