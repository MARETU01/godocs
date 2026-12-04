import { expect, test } from 'vitest'
import { csvCells, csvColumn, indexCsv, writeCsvCell } from './csv'

test('keeps BOM, row endings, quotes and untouched fields when replacing one cell', () => {
  const original = '\uFEFFitem,note\r\n"tea, green","first\r\nsecond ""line"""\r\ncoffee,'
  const table = indexCsv(original)
  expect(table.columns).toBe(2)
  expect(table.rows).toHaveLength(3)
  const [item,note] = csvCells(original,table.rows![1]!,0,2)
  expect(item!.value).toBe('tea, green')
  expect(note!.value).toBe('first\r\nsecond "line"')
  expect(writeCsvCell(original,note!,note!.value)).toBe(original)
  expect(writeCsvCell(original,item!,'中文 "茶"')).toBe(
    '\uFEFFitem,note\r\n"中文 ""茶""","first\r\nsecond ""line"""\r\ncoffee,')
})

test('distinguishes missing fields and empty fields on ragged records', () => {
  const original = 'one\nthree,,last\r\n'
  const table = indexCsv(original)
  expect(table.columns).toBe(3)
  expect(table.rows).toHaveLength(2)
  const [missing] = csvCells(original,0,2,1)
  expect(writeCsvCell(original,missing!,'appended')).toBe('one,,appended\nthree,,last\r\n')
  const [,empty] = csvCells(original,table.rows![1]!,0,3)
  expect(writeCsvCell(original,empty!,'filled')).toBe('one\nthree,filled,last\r\n')
  const [only] = csvCells('value',0,0,1)
  expect(writeCsvCell('value',only!,'')).toBe('""')
  expect(indexCsv('')).toEqual({rows:[0],columns:1})
})

test('reports malformed logical records and labels columns beyond Z', () => {
  expect(indexCsv('"a\nb",ok\n"invalid"x,y')).toEqual({invalidRow:2})
  expect(indexCsv('un"quoted,value')).toEqual({invalidRow:1})
  expect(indexCsv('a,"unclosed')).toEqual({invalidRow:1})
  expect([0,25,26,51,52,701,702].map(csvColumn)).toEqual(['A','Z','AA','AZ','BA','ZZ','AAA'])
})
