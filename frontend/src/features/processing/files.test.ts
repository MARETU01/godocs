import { strFromU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { word, zipEntries } from './files'

describe('local document output',()=>{
  it('writes an editable OOXML document with page breaks and safe XML',()=>{
    const contents=unzipSync(word(['中英文 & <document>','Second page']))
    expect(Object.keys(contents).sort()).toEqual(['[Content_Types].xml','_rels/.rels','word/document.xml'])
    const xml=strFromU8(contents['word/document.xml']!)
    expect(xml).toContain('中英文 &amp; &lt;document&gt;')
    expect(xml).toContain('<w:br w:type="page"/>')
    expect(xml).toContain('Second page')
  })
  it('bounds ZIP metadata and disallows unsafe member paths',()=>{
    const data=zipSync({'../outside':Uint8Array.of(1)})
    expect(()=>zipEntries(data)).toThrow('format')
    expect(()=>zipEntries(Uint8Array.of(1))).toThrow('format')
  })
})
