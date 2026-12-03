export const release = 'v0.2.0'
export const revision = 'f01a1827a39d4d9edede31a3512b9c9151ca31b9'
export const root = '/assets/libreoffice-wasm-' + release

const downloads = 'https://github.com/eze-paz/libreoffice-wasm/releases/download/' + release + '/'
const source = 'https://raw.githubusercontent.com/eze-paz/libreoffice-wasm/' + revision + '/'

export const assets = [
  ['bin/soffice.js.gz', downloads + 'soffice.js.gz', 'edac977a054d0368bcb888dde14dd0316dd7b3239b893f1477996d8f44ea1fb6'],
  ['bin/soffice.wasm.gz', downloads + 'soffice.wasm.gz', 'e1c64d5c9b6064165c5db990f4ec7906c33808dab7e1e54a77e1f77d7f4b91d4'],
  ['bin/soffice.data.gz', downloads + 'soffice.data.gz', '853808776c063a5a9d3268edeef8b935c2e8642cb1b39f69136b1c75f72876eb'],
  ['bin/soffice.data.js.metadata.gz', downloads + 'soffice.data.js.metadata.gz', '3fd87295c32661396afe619810b604761520c1c56061f7a90d1690546c587c30'],
  ['coop.js', source + 'coop.js', 'a7ed1badf4b3d5bf7d2c4117e097d0aaa724e0f26cf6f216fe5e9fae9f110a2b'],
  ['adapter-license.txt', source + 'LICENSE', '5dbbc09136fa6cbb2b010dbdac08ad6a75c042eeb33fde81dfe82bb3eb819c46'],
  ['runtime-license.txt', source + 'licenses/LibreOffice-LICENSE.txt', '0a56584865fa7fb441cbb230810445d2f5a14fc29be7860c4943f4e3be5d254e'],
  ['runtime-notice.txt', source + 'licenses/LibreOffice-NOTICE.txt', '8d34210ebbfaee4ba258ef7b30c3044170f356ab82c8259c81b53860bcdeef7b'],
]

export const assetCache = new URL('./.engines/libreoffice-' + release + '/', import.meta.url)

export const enginePolicy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-src 'self' about:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'"
