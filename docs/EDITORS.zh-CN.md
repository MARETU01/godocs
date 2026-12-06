# 文档编辑器

[English](EDITORS.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 打开和保存 Office 文档

在工作台打开 DOCX、XLSX 或 PPTX 文件，再选择**编辑**。默认可执行文件和镜像从 GoDocs 同一来源提供内嵌的 ZetaOffice WebAssembly 编辑器。可以点击编辑器上方的**保存**、使用编辑器的保存命令，或按 **Ctrl+S**（macOS 为 **⌘S**）。GoDocs 校验导出的 OOXML，并添加新版本。

每个编辑会话从打开时的版本开始。如果另一标签先保存或恢复了不同的版本，提交时可能产生冲突。GoDocs 保留已提交的版本，并提供**下载未保存的副本**。核对版本后再应用待保存的修改。 [条件写入](API.zh-CN.md#版本与条件写入)

## 浏览器与文档要求

本机通过回环地址使用 HTTP，远程使用 HTTPS。代理须保留 COOP 和 COEP 响应头。编辑器要求浏览器支持 WebAssembly 线程和将 OffscreenCanvas 转移给 Worker。真实编辑测试在 Chromium 中运行。在 Writer 中点击 DOCX 正文后即可使用系统输入法，确认的文字会写入当前光标或选区。

输入和输出分别受 64 MiB 及配置上传上限中的较低值限制。渲染器提供简体中文回退字体。OOXML 保真度取决于 LibreOffice 导入导出过滤器及可用字体。如果编辑器无法运行，PNG 和 PDF 等其他格式的预览仍按[格式矩阵](FORMATS.zh-CN.md)提供。Office PDF 预览需要有可用的转换引擎。

内嵌的 LibreOffice 浏览器转换器在排版 PPTX 预览前加载 Noto Sans CJK SC。配置的命令行引擎使用自身运行环境的字体。浏览器 PDF 预览可在结果有效期内在同一标签中复用，每份预览对应生成时使用的文档版本。 [Docker HTTPS 配置](DOCKER.zh-CN.md#使用-https)

## 标签页与恢复

切换或停靠标签时保留现有 Office 会话。后台停留 30 秒且自打开或上次保存成功以来没有编辑输入的干净实例可以释放。未保存的 Office 修改留在当前浏览器会话。刷新或关闭前请先保存，或在界面提供选项时下载恢复副本。重新打开 Office 标签后会加载最新已提交版本，文本和 CSV 编辑器还可恢复本地草稿。 [工作台](WORKBENCH.zh-CN.md)

## CSV 编辑

打开 UTF-8 逗号分隔的 CSV 文件可查看表格。用方向键在单元格间移动，点击或按 **Enter** 开始编辑，再按 **Enter** 结束，按 **Shift+Enter** 在单元格中换行。首行及其他记录均可编辑。

表格编辑保留 BOM、记录之间的换行和未修改字段。切换到**源码**可编辑原始 CSV 或修正引号错误。CSV 使用文本编辑器的 4 MiB 限制、草稿恢复、自动保存和版本历史。

## 验证 Office 保存

Chromium 测试打开合成的 DOCX、XLSX 和 PPTX 文档，保存修改、检查生成的 OOXML，再打开已提交版本。可对已构建的可执行文件运行，也可设置 `GODOCS_E2E_BASE_URL` 测试正在运行的一次性部署。

```sh
npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
```

[浏览器测试准备](../frontend/README.zh-CN.md#浏览器流程测试)
