# Roadmap and Historical Verification

English | [简体中文](ROADMAP.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Current Scope

GoDocs includes the document workbench, conditional saves and revision history, server jobs with pinned inputs, PDF and OCR tools, and browser Office editing and conversion. For current behavior, requirements, and how to verify them, see [Architecture](ARCHITECTURE.md), [Formats](FORMATS.md), and [Development](DEVELOPMENT.md).

## Follow-up Work

- Extend Office round-trip coverage for complex layouts, larger workbooks, and conflict recovery.
- Improve PDF-to-Word reconstruction for image-heavy, complex-table, and mixed-column documents. Evaluate PDF-to-XLSX and PDF-to-PPTX separately.
- Extend OCR and font-fidelity coverage with multilingual scans. Evaluate searchable PDF output, PDF/A, layout and sheet selection, and document thumbnails.
- Evaluate resumable uploads, aggregate quotas, proactive integrity checks, workspace metadata import and export, and multi-user isolation.

## Historical Engine and Deployment Checks

These results describe earlier builds and environments. For the current acceptance checks, use the [development guide](DEVELOPMENT.md#checks-and-continuous-integration).

An earlier Windows amd64 run with Go 1.27.4 and Node.js 26.14.0 verified real LibreOffice 26.8.3.1 PDF output and page counts for DOCX, XLSX, PPTX, Markdown, and HTML. Poppler 26.09.0 verified PDF image export and editable Word text. Pandoc 3.14 exercised Markdown/DOCX and Markdown/EPUB round trips. Tesseract 5.5.3.20260724 recovered English text from an image-only PDF. Eight Chromium and WebKit tests passed against the embedded build of that period.

Earlier Actions runs exercised the retired lightweight and full Compose profiles, including Linux-sandboxed LibreOffice and Pandoc. An ONLYOFFICE 10.0.0 test verified the old save callback in Chromium by checking the saved Word XML. The current editor uses the embedded ZetaOffice runtime. [Historical container run](https://github.com/MARETU01/godocs/actions/runs/46920623649) · [Historical Office run](https://github.com/MARETU01/godocs/actions/runs/46920623890)

Earlier browser-engine studies recorded results for Pandoc, LibreOffice, and OCR with synthetic fixtures. [Historical provider measurements](adr/0003-browser-processing.md#historical-windows-amd64-measurements)

## Historical Save Benchmark

The benchmark ran on Windows amd64 with Go 1.27.4, an Intel Core i5-1240P, and the local temporary filesystem. It used a 55,296-byte text payload and its base version. Attempts include conflicts and admission limits.

```sh
go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchtime 250ms -benchmem
```

| Parallel workers | Attempts | Mean attempt time |
| ---: | ---: | ---: |
| 1 | 13 | 22.44 ms |
| 2 | 24 | 12.48 ms |
| 4 | 42 | 7.43 ms |
