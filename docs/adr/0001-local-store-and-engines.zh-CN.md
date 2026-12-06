# ADR 0001 — 本地存储与进程边界

[English](0001-local-store-and-engines.md) | 简体中文

[文档索引](../README.zh-CN.md) · [项目 README](../../README.zh-CN.md)

## 背景

GoDocs 的原始设计沿用了 GoThrough 提交 `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c` 中的 Go/Gin 服务组装、React/Vite 前端、YAML 优先级及嵌入式构建。文档工作台需要保留历史版本与持久化处理任务。

## 决策

用本地 JSON 目录统一发布文档元数据及文件夹变更。文档内容和任务结果保存在受限路径下。使用操作系统排他锁，每个数据目录只运行一个实例。如果未来的工作区规模或并发写入需要事务型嵌入索引，应考虑兼容现有数据的迁移路径。

轻量转换使用 Go 库，可选命令行适配器使用明确的进程边界。分发组件的许可审查独立于 GoDocs 源码的 MIT 授权。

## 状态

存储决策仍然有效。早期实现使用独立 ONLYOFFICE 集成，PDF 转 Word 以提取文字为主。现行发行版内嵌 ZetaOffice，浏览器引擎和 PDF 重建以当前指南为准。 [架构](../ARCHITECTURE.zh-CN.md) · [浏览器处理](0003-browser-processing.zh-CN.md) · [许可](../LICENSES.zh-CN.md)
