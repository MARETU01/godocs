# ADR 0001 — Local store and process boundaries

GoDocs retains GoThrough’s Go/Gin service composition, React/Vite frontend, YAML override hierarchy and embedding flow from default branch commit `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`. The domain replaces transfer and clipboard state with a document catalog, immutable versions, scoped editor sessions and persistent jobs.

A local JSON catalog makes reads inexpensive and lets folder mutations publish together. Document content and job results live in separate confined files. The concurrency policy is a single running instance per data directory with an OS lock. Reconsider an embedded transactional index when large libraries or multiple workspace actors need stronger independent mutation throughput. Keep the migration backward compatible.

Goldmark, Excelize and pdfcpu cover lightweight conversions. LibreOffice, Pandoc, Poppler and Tesseract run through executable adapters with a Linux sandbox. ONLYOFFICE has a separate health and authenticated save boundary. The first release favors editable PDF-to-Word text extraction and per-page OCR recovery. More complex document reading order and geometry reconstruction require a dedicated engine and fidelity acceptance criteria.

The project keeps its pre-existing MIT grant and links upstream dependencies. Before distributing the full image, the owner must confirm corresponding-source distribution for bundled binaries and the notices for the shipped components. Before making Office available externally, the owner must choose the edition and licenses appropriate for the deployment and keep upstream branding as required. These decisions apply separately from GoDocs’ code license.

[简体中文](0001-local-store-and-engines.zh-CN.md) · [Engineering and release decisions](0002-build-and-release.md)
