export const editorVersion = '2025-05-13'
export const editorRevision = 'efaf0670b4d055f838a2849becb10f08aa06a257'
const editorSource = 'https://raw.githubusercontent.com/LibreOffice/core/' + editorRevision + '/'
export const editorRoot = '/assets/zetaoffice-' + editorVersion
export const editorCache = new URL('./.engines/zetaoffice-' + editorVersion + '/', import.meta.url)

// The upstream CDN uses a rolling URL. Accept only this verified snapshot.
export const editorAssets = [
  ['soffice.js', '5143e5354f470b87f86ba272bcfef857bd13e6f07b59666e48a7ccb89643cd77'],
  ['soffice.data.js.metadata', '5d9d909d0b9b38443c0f19704032d0fc12d654f6c9c24c2c3b237739c4848ae3'],
  ['soffice.wasm.br', 'a11808aaba3c9a4412a865bde645247fd9d0b262b5baa0680a9fced29a8656e4', 36_279_250],
  ['soffice.data.br', '9d3c1cf3c904ce570905052ba6844f3383fde93ad1267b65a3ae4b236db2fd05', 15_891_013],
]

export const notoRevision = '523d033d6cb47f4a80c58a35753646f5c3608a78'
const notoSource = 'https://raw.githubusercontent.com/notofonts/noto-cjk/' + notoRevision + '/'
export const cjkFontName = 'NotoSansCJKsc-Regular.otf'
export const editorFonts = [
  [cjkFontName, notoSource + 'Sans/OTF/SimplifiedChinese/' + cjkFontName,
    '2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b'],
  ['noto-cjk-license.txt', notoSource + 'LICENSE',
    '6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2'],
]
export const editorNotices = [
  ['runtime-COPYING.txt', editorSource + 'COPYING',
    '8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903'],
  ['runtime-COPYING.MPL.txt', editorSource + 'COPYING.MPL',
    '1f256ecad192880510e84ad60474eab7589218784b9a50bc7ceee34c2b91f1d5'],
]

export const editorPolicy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
