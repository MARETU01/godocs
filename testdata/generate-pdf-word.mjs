import { readFile, writeFile } from 'node:fs/promises'

// Synthetic inputs with explicit PDF positioning and base fonts, without
// copying an embedded commercial font or any real paper.
const objects = [null]
const add = value => (objects.push(value), objects.length-1)
const ref = id => id+' 0 R'
const stream = (dict,bytes) => {
  const data=Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes,'latin1')
  return Buffer.concat([Buffer.from('<< '+dict+' /Length '+data.length+' >>\nstream\n'),data,Buffer.from('\nendstream')])
}
const catalog=add('')
const pages=add('')
const normal=add('<< /Type /Font /Subtype /Type1 /BaseFont /TimesNewRomanPSMT /Encoding /WinAnsiEncoding >>')
const bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /TimesNewRomanPS-BoldMT /Encoding /WinAnsiEncoding >>')
const italic=add('<< /Type /Font /Subtype /Type1 /BaseFont /TimesNewRomanPS-ItalicMT /Encoding /WinAnsiEncoding >>')
const chinese=add('<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts ['+ref(objects.length+1)+'] >>')
add('<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /DW 1000 >>')
const photo=add(stream('/Type /XObject /Subtype /Image /Width 1120 /Height 500 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',
  await readFile(new URL('ocr-sample.jpg',import.meta.url))))
const literal = text => '('+text.replaceAll('\\','\\\\').replaceAll('(','\\(').replaceAll(')','\\)')+')'
const put = (font,size,x,y,text) => 'BT /'+font+' '+size+' Tf 0 Tw 1 0 0 1 '+x+' '+y+' Tm '+literal(text)+' Tj ET\n'
const scaleGlyph = Object.fromEntries([...('abcdefghijklmnopqrstuvwxyz')].map((letter,i)=>[letter,
  [444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444][i]]))
Object.assign(scaleGlyph,Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter,i)=>[letter,
  [722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611][i]])))
Object.assign(scaleGlyph,{'.':250,',':250,'-':333})
const extent = (text,size,isBold=false)=>[...text].reduce((sum,letter)=>sum+(letter===' ' ? 250 :
  scaleGlyph[letter] ?? 500)+(isBold&&letter!==' ' ? 12 : 0),0)*size/1000
const center = (font,size,y,text)=>put(font,size,(595.28-extent(text,size,font==='B'))/2,y,text)
const stroke = (x,y,xx,yy)=>x+' '+y+' m '+xx+' '+yy+' l S\n'
const kids=[]
function page(width,height,body,rotate=0) {
  const contents=add(stream('',body))
  kids.push(add('<< /Type /Page /Parent '+ref(pages)+' /MediaBox [0 0 '+width+' '+height+'] /Rotate '+rotate+
    ' /Resources << /Font << /R '+ref(normal)+' /B '+ref(bold)+' /I '+ref(italic)+' /C '+ref(chinese)+
    ' >> /XObject << /Im1 '+ref(photo)+' >> >> /Contents '+ref(contents)+' >>'))
}

page(595.28,841.89,center('B',16,635,'Synthetic Forecast Evaluation')+
  center('I',12,598,'A layout preservation study')+
  center('R',14,504,'Alex Sample')+center('R',14,475,'Robin Example')+
  center('R',12,92,'December 2026'))

const firstLine='Forecasts are evaluated on the held-out sample.'
const secondLine='The forecasting pipeline compares revised models.'
const line = (x,y,value,spacing)=>'BT /R 12 Tf '+spacing+' Tw 1 0 0 1 '+x+' '+y+' Tm '+literal(value)+' Tj ET\n'
const justify = (x,y,value)=>line(x,y,value,(523-x-extent(value,12))/(value.split(' ').length-1))
const pieces=[['forecas','t'],['an','d'],['be','fore'],['blam','ing'],['1,1','88'],['20','25'],['und','er'],['Out-','of-','Sample']]
let split=''
let x=72
for (const group of pieces) {
  // A font-resource boundary makes PDF.js deliver different TextItems even
  // when the glyphs belong to one word or number with no visible space.
  for (const [index,chunk] of group.entries()) {
    split+=put(index%2 ? 'I' : 'R',12,x,662,chunk)
    x+=extent(chunk,12)+.14
  }
  x+=4.1
}
const tableText=[['Sample','Observations','Change'],['Baseline','1,188','12.5%'],['Revised','2,025','-3.0%']]
const rows=[408,384,360,336]
const cols=[72,210,382,523]
const table=rows.map(y=>stroke(72,y,523,y)).join('')+cols.map(x=>stroke(x,336,x,408)).join('')+
  tableText.map((row,i)=>row.map((label,j)=>put(i?'R':'B',11,cols[j]+7,rows[i]-16,label)).join('')).join('')
page(595.28,841.89,
  put('B',16,72,770,'Observations and results')+
  justify(90,736,firstLine)+justify(72,721,secondLine)+put('R',12,72,706,'These observations are collected before each review.')+
  split+put('R',12,72,633,'Temperature: 20 \xb1 2 \xb0C; efficiency 99.5%.')+
  put('R',12,72,604,'H')+put('R',8,81,601,'2')+put('R',12,86,604,'O and x')+put('R',8,125,609,'2')+
  '0.08 0.25 0.62 rg '+put('I',12,72,568,'An italic blue observation.')+'0 g\n'+stroke(72,565,192,565)+
  'BT /C 12 Tf 1 0 0 1 72 527 Tm <4e2d65876d4b8bd5> Tj ET\n'+put('R',12,129,527,'with English')+
  table+'q 180 0 0 80 72 200 cm /Im1 Do Q\n'+put('R',10,72,181,'Figure 1. Synthetic sample image.'))

const left=['The first column starts with independent prose.','It follows the left-hand reading order.',
  'The final statement stays in the first column.','This line closes the left column.']
const right=['The second column starts after the first.','It contains a separate topic and example.',
  'A parallel baseline is not a table row.','This line closes the right column.']
page(595.28,841.89,center('B',16,776,'Two-column proceedings')+
  left.map((value,i)=>put('R',11,58,720-i*15,value)).join('')+
  right.map((value,i)=>put('R',11,325,720-i*15,value)).join('')+center('R',10,52,'Page three footer'))

page(390,560,'q 0 1 -1 0 390 0 cm\n'+put('B',16,50,335,'Landscape research note')+
  put('R',12,50,295,'Keep the original rotation and landscape page geometry.')+'Q\n',90)

page(595.28,841.89,put('B',16,72,771,'Digital heading above a scanned region')+
  'q 420 0 0 187.5 72 440 cm /Im1 Do Q\n'+put('R',12,72,410,'Digital caption stays editable.'))

objects[catalog]='<< /Type /Catalog /Pages '+ref(pages)+' >>'
objects[pages]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.map(ref).join(' ')+'] >>'
let offset=0
const chunks=[]
const positions=[]
function append(value) {
  const data=Buffer.isBuffer(value) ? value : Buffer.from(value,'latin1')
  chunks.push(data)
  offset+=data.length
}
append('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')
for (let i=1;i<objects.length;i++) {
  positions.push(offset)
  append(i+' 0 obj\n')
  append(objects[i])
  append('\nendobj\n')
}
const xref=offset
append('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+positions.map(value=>String(value).padStart(10,'0')+' 00000 n \n').join('')+
  'trailer\n<< /Size '+objects.length+' /Root '+ref(catalog)+' >>\nstartxref\n'+xref+'\n%%EOF\n')
await writeFile(new URL('pdf-word-layout.pdf',import.meta.url),Buffer.concat(chunks))
