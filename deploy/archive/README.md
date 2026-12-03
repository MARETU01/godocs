# GoDocs

[简体中文](README.zh-CN.md)

Extract the archive into its own directory, open a terminal there and run `./godocs` (Linux or macOS) or `.\godocs.exe` (Windows PowerShell). Browse to [127.0.0.1:9816](http://127.0.0.1:9816). Edit `config/config.yaml` for local settings and keep the working directory and data location consistent. Stop GoDocs before backing up the entire data directory. For shared access, set a strong site password, TLS and the public browser origin.

This package includes the web interface, built-in PDF tools, and on-device OCR, Pandoc and LibreOffice conversion. Compatible browsers can export DOCX, XLSX and PPTX directly to PDF. Use external CLI engines for additional formats or an independently deployed ONLYOFFICE Docs service for Office editing. [Project documentation](https://github.com/MARETU01/godocs/tree/main/docs)

See `LICENSE`, `LICENSES.md` and `THIRD-PARTY-NOTICES.txt` for license information, and `go-dependencies.txt` and `frontend.cdx.json` for dependency inventories. Compare the archive's SHA-256 against the release's `SHA256SUMS` file before installing.
