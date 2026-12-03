import { readFileSync } from 'node:fs'
import { release, revision } from './libreoffice-assets.mjs'

const sbom = JSON.parse(readFileSync(0, 'utf8'))
sbom.components.push({
  type: 'application',
  'bom-ref': 'libreoffice-wasm@' + release,
  name: 'LibreOffice WASM',
  version: release,
  licenses: [{ license: { id: 'MPL-2.0' } }],
  externalReferences: [
    { type: 'vcs', url: 'https://github.com/LibreOffice/core/tree/7528c0d406012e10c6ce34c3f24bf277302ec695' },
    { type: 'build-system', url: 'https://github.com/eze-paz/libreoffice-wasm/tree/' + revision + '/build' },
    { type: 'distribution', url: 'https://github.com/eze-paz/libreoffice-wasm/releases/tag/' + release },
  ],
})
sbom.dependencies.find(entry => entry.ref === sbom.metadata.component['bom-ref']).dependsOn.push('libreoffice-wasm@' + release)
sbom.dependencies.push({ ref: 'libreoffice-wasm@' + release, dependsOn: [] })
console.log(JSON.stringify(sbom, null, 2))
