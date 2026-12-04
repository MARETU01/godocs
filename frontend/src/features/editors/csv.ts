type CellRange = {start: number; end: number; value: string; missing: number}

function recordEndLength(source: string, offset: number) {
  if (source[offset] === '\n') return 1
  if (source[offset] === '\r') {
    if (source[offset+1] === '\n') return 2
    if (offset+1 === source.length) return 1
  }
  return 0
}

function readRow(source: string, offset: number, field?: (column: number, start: number, end: number) => void) {
  let columns = 0
  for (;;) {
    const start = offset
    if (source[offset] === '"') {
      for (;;) {
        const quote = source.indexOf('"',offset+1)
        if (quote < 0) return
        if (source[quote+1] !== '"') {
          offset = quote+1
          break
        }
        offset = quote+1
      }
      if (offset < source.length && source[offset] !== ',' && !recordEndLength(source,offset)) return
    } else {
      while (offset < source.length && source[offset] !== ',' && !recordEndLength(source,offset)) {
        if (source[offset] === '"') return
        offset++
      }
    }
    field?.(columns,start,offset)
    columns++
    if (source[offset] !== ',') return {end:offset, next:offset+recordEndLength(source,offset), columns}
    offset++
  }
}

export function indexCsv(source: string) {
  let offset = source.charCodeAt(0) === 0xfeff ? 1 : 0
  const rows: number[] = []
  let columns = 1
  do {
    const row = readRow(source,offset)
    if (!row) return {invalidRow:rows.length+1} as const
    rows.push(offset)
    columns = Math.max(columns,row.columns)
    offset = row.next
  } while (offset < source.length)
  return {rows,columns}
}

export function csvCells(source: string, offset: number, first: number, width: number) {
  const cells: CellRange[] = []
  const row = readRow(source,offset,(column,start,end) => {
    if (column < first || column >= first+width) return
    const value = source[start] === '"' ? source.slice(start+1,end-1).replaceAll('""','"') : source.slice(start,end)
    cells.push({start,end,value,missing:0})
  })
  if (!row) return cells
  for (let column = first+cells.length; column < first+width; column++) {
    cells.push({start:row.end,end:row.end,value:'',missing:column-row.columns+1})
  }
  return cells
}

export function writeCsvCell(source: string, cell: CellRange, value: string) {
  if (value === cell.value) return source
  const quoted = source[cell.start] === '"' || /[",\r\n]/.test(value) ||
    !value && source[cell.start-1] !== ',' && source[cell.end] !== ','
  const field = quoted ? '"' + value.replaceAll('"','""') + '"' : value
  return source.slice(0,cell.start) + ','.repeat(cell.missing) + field + source.slice(cell.end)
}

export function csvColumn(index: number) {
  let name = ''
  for (let n = index+1; n > 0; n = Math.floor((n-1)/26)) {
    name = String.fromCharCode(65+(n-1)%26) + name
  }
  return name
}
