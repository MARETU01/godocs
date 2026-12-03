# ADR 0003 — Browser document processing

[简体中文](0003-browser-processing.zh-CN.md)

GoDocs describes providers per operation and preserves its server task API. Native Goldmark, Excelize and pdfcpu remain part of the server. PDF.js runs its document worker in the browser and renders bounded canvases. Tesseract uses a classic worker, a selected LSTM core and locally bundled English and Simplified Chinese models. Device tasks use one active execution slot per tab and are separate from the persistent Go task queue. The device fetches fixed revision URLs, verifies the version, and offers a short-lived local download. Closing the tab stops processing. [API](../API.md) · [Security](../SECURITY.md)

## Provider decisions

| Provider | Decision |
| --- | --- |
| PDF.js 6.5.438 | Reuse the preview dependency, local character maps, fonts and image decoders for extraction, image export and OCR rasterization. Text-to-DOCX uses the same minimal OOXML layout as GoDocs' native generator, with explicit page breaks. |
| Tesseract.js and Core 7.0.0 | Pin both packages. Bundle baseline, SIMD and relaxed-SIMD LSTM builds and both `4.0.0_best_int` models from the locked model packages. Manage the native worker directly with the pinned upstream protocol so it can be terminated even during initialization. |
| Pandoc 3.10 through `pandoc-wasm@1.1.0` | Optional local browser build. Six conversions verified in Chromium and WebKit. Use the upstream WASI adapter with an in-memory file map, fixed options and HTML sanitization. The module cannot provide this project's PDF conversion path. Default builds exclude this GPL binary while its corresponding-source distribution is reviewed. |
| LibreOffice / ZetaOffice WASM | An isolated test adapter exercises the official demo, or a separately provisioned loopback copy. The demo uses Emscripten and cross-origin isolation. Chromium converted synthetic DOCX, XLSX and PPTX to readable PDFs. WebKit timed out while loading the module. The tested demo uses a mutable `zetaoffice_latest` runtime path. Without a verified offline resource set and compatible origin policy, the provider remains outside the GoDocs app. |
| Back-end WASI | The pinned Pandoc module imports only WASI Preview 1 and exports a GHC reactor API. wazero v1.12.0 rejects the module's tag section under default features. Enabling its experimental exception handling gets as far as validation of a legacy exception instruction, which the runtime rejects. There is no server WASM converter or new Go runtime dependency. |

The LibreOffice study recorded 22.18 s startup in Chromium on the isolated public demo. It observed a 36,279,250-byte WASM response, 15,891,013 bytes of data and a 171,649-byte loader. Synthetic Word, spreadsheet and slides conversion returned one, two and two pages in about 1.23 s, 0.86 s and 0.85 s respectively. The study verified extracted text. It did not establish offline reproducibility, CJK font fidelity, visual parity, ODF exports, TXT-to-DOCX or HTML/Markdown-to-PDF in LOWA. A separate isolated origin would be required before testing compatibility with the current ONLYOFFICE iframe policy.

There is no measured WASM peak memory in browsers. Browser-visible JavaScript heap metrics do not measure worker linear memory or native canvas allocations. The device bounds are enforced at the application level. The wazero experiment used a 512 MiB linear-memory ceiling and a cancellable context during compilation.

## Windows amd64 measurements

The embedded executable rebuilt from the base commit was 42,792,448 bytes. The default build is 62,271,488 bytes, including 16,484,671 bytes of OCR resources and 2,893,960 bytes of PDF.js supporting assets. The local Pandoc build is 121,047,552 bytes. Its WASM module is 58,580,800 bytes.

One Playwright run measured English OCR initialization and computation at 404 and 207 ms in Chromium and 342 and 180 ms in WebKit. For the optional Markdown-to-DOCX workflow the corresponding times were 504 and 444 ms in Chromium and 1,507 and 509 ms in WebKit. These are observed UI phase durations on synthetic fixtures. Chromium exposed a coarse 10,000,000-byte main-thread JS heap sample.

[PDF.js](https://github.com/mozilla/pdf.js) · [Tesseract.js worker API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) · [Pandoc WASM](https://github.com/pandoc/pandoc-wasm) · [LibreOffice WASM build](https://github.com/LibreOffice/core/blob/master/static/README.wasm.md) · [ZetaOffice study example](https://github.com/allotropia/zetajs/tree/main/examples/convertpdf) · [wazero](https://github.com/tetratelabs/wazero)
