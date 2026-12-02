# 开发与测试

[English](DEVELOPMENT.md)

使用 Go 1.27.4 和 Node.js 26.14.0。Windows 可在 Git Bash 中使用 GNU Make，也可直接在 PowerShell 执行 README 的构建命令。

```sh
make install
make dev
```

也可以分别运行 `go run ./cmd` 和 `npm --prefix frontend run dev`。Vite 默认把 API 转发到 9816，可用 `GODOCS_DEV_API_TARGET` 覆盖。生产构建使用 `make build`。生成文件由 Git 忽略，`make clean` 只清理可重建的产物。

```sh
make test
make test-race
npm --prefix frontend exec -- playwright install chromium webkit
make test-e2e
go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...
npm --prefix frontend audit
```

Race Detector 需要 CGO 和本机 C 编译器。配置外部引擎后，可用 `GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1` 运行集成组。样例包括带中文、图片和表格的 DOCX、多表和公式 XLSX、多页 PPTX、扫描 PDF 和 Markdown。`uv run testdata/generate.py` 可重新生成二进制样例。

转换回归先检查页数和文本，再检查 `word/document.xml` 的可编辑文字、Excelize 的工作表和公式。用相同 Poppler 和系统字体渲染后再比较版面，并记录引擎版本。

`go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchmem` 重现约 54 KiB 文本的并发保存，统计包含冲突与准入限制的保存尝试。记录文件系统、CPU、系统、Go 版本和并发数后再比较结果。

发布工作流默认仅构建产物。正式版本标签、草稿 Release 和镜像推送由仓库所有者授权。
