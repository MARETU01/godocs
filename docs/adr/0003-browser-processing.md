# ADR 0003 — Browser document processing

English | [简体中文](0003-browser-processing.zh-CN.md)

[Documentation index](../README.md) · [Project README](../../README.md)

GoDocs describes providers per operation and preserves its server task API. Native Goldmark, Excelize and pdfcpu remain part of the server. PDF.js runs its document worker in the browser and renders bounded canvases. Tesseract uses a classic worker, a selected LSTM core and locally bundled English and Simplified Chinese models. Device tasks use one active execution slot per tab and are separate from the persistent Go task queue. The device fetches fixed revision URLs, verifies the version, and offers a short-lived local download. Closing the tab stops processing. [API](../API.md) · [Security](../SECURITY.md)

## Provider Decisions

| Provider | Decision |
| --- | --- |
| PDF.js 6.5.438 | Reuse the preview dependency, local character maps, fonts and image decoders for extraction, image export and OCR rasterization. Text-to-DOCX uses the same minimal OOXML layout as GoDocs' native generator, with explicit page breaks. |
| Tesseract.js and Core 7.0.0 | Pin both packages. Bundle baseline, SIMD and relaxed-SIMD LSTM builds and both `4.0.0_best_int` models from the locked model packages. Manage the native worker directly with the pinned upstream protocol so it can be terminated even during initialization. |
| Pandoc 3.10 through `pandoc-wasm@1.1.0` | Default browser engine for six structural conversions. Use the upstream WASI adapter with an in-memory file map, fixed options and HTML sanitization. |
| LibreOffice WASM v0.2.0 | Default browser engine for DOCX, XLSX and PPTX to PDF where JSPI and shared WebAssembly memory are available. The headless frame uses pinned assets, cooperative threads and CSP-compatible script loading. The frame is independent of the interactive Office editor. |
| Back-end WASI | The pinned Pandoc module imports only WASI Preview 1 and exports a GHC reactor API. wazero v1.12.0 rejects the module's tag section under default features. Enabling its experimental exception handling gets as far as validation of a legacy exception instruction, which the runtime rejects. There is no server WASM converter or new Go runtime dependency. |

The earlier ZetaOffice study used an isolated demo with a mutable runtime URL. For the default release, the v0.2.0 cooperative build serves gzip assets from the GoDocs binary. The application opens one headless frame per input and discards it on completion or cancellation. Cooperative WASM threads share the browser's UI thread, so synchronous conversion can delay cancellation. The existing server LibreOffice provider offers additional conversion formats and uses installed fonts.

There is no measured WASM peak memory in browsers. Browser-visible JavaScript heap metrics do not measure worker linear memory or native canvas allocations. The device bounds are enforced at the application level. The wazero experiment used a 512 MiB linear-memory ceiling and a cancellable context during compilation.

## Historical Windows amd64 Measurements

An earlier Windows amd64 executable with both conversion engines measured about 202 MB. These measurements apply to the experimental builds and fixtures of that period. The upstream Pandoc WASM module occupies 58,580,800 bytes and the LibreOffice files are stored compressed.

The earlier Playwright study measured English OCR initialization and computation at 404 and 207 ms in Chromium and 342 and 180 ms in WebKit. For Markdown-to-DOCX the corresponding times were 504 and 444 ms in Chromium and 1,507 and 509 ms in WebKit. These were UI phase durations on synthetic fixtures.

[PDF.js](https://github.com/mozilla/pdf.js) · [Tesseract.js worker API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) · [Pandoc WASM](https://github.com/pandoc/pandoc-wasm) · [LibreOffice WASM build](https://github.com/LibreOffice/core/blob/master/static/README.wasm.md) · [ZetaOffice study example](https://github.com/allotropia/zetajs/tree/main/examples/convertpdf) · [wazero](https://github.com/tetratelabs/wazero)
