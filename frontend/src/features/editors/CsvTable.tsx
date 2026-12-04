import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { csvCells, csvColumn, writeCsvCell } from './csv'

const rowsPerPage = 40
const columnsPerPage = 16

export default function CsvTable({source,rows,columns,readOnly,update}: {
  source: string; rows: number[]; columns: number; readOnly: boolean; update: (source: string) => void
}) {
  const {t} = useTranslation()
  const [position,setPosition] = useState({row:0,column:0})
  const [editing,setEditing] = useState<{source:string; cell:ReturnType<typeof csvCells>[number]}>()
  const table = useRef<HTMLTableElement>(null)
  const restoreFocus = useRef(false)
  const row = Math.min(position.row,rows.length-1)
  const column = Math.min(position.column,columns-1)
  const firstRow = row-row%rowsPerPage
  const firstColumn = column-column%columnsPerPage
  const lastRow = Math.min(firstRow+rowsPerPage,rows.length)
  const lastColumn = Math.min(firstColumn+columnsPerPage,columns)
  const headings = Array.from({length:lastColumn-firstColumn},(_,index)=>csvColumn(firstColumn+index))
  const visible = useMemo(() => rows.slice(firstRow,lastRow).map(offset =>
    csvCells(source,offset,firstColumn,lastColumn-firstColumn)), [source,rows,firstRow,lastRow,firstColumn,lastColumn])

  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      table.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus()
    }
  },[position,editing])

  function goTo(nextRow: number, nextColumn: number, focus = false) {
    restoreFocus.current = focus
    setPosition({row:Math.max(0,Math.min(nextRow,rows.length-1)),column:Math.max(0,Math.min(nextColumn,columns-1))})
    setEditing(undefined)
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, row: number, column: number) {
    switch (event.key) {
    case 'ArrowUp': row--; break
    case 'ArrowDown': row++; break
    case 'ArrowLeft': column--; break
    case 'ArrowRight': column++; break
    default: return
    }
    event.preventDefault()
    goTo(row,column,true)
  }

  return <div className="csv-view">
    <div className="csv-scroll">
      <table className="csv-table" aria-label={t('csv.table')} ref={table}>
        <thead><tr><td />{headings.map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{visible.map((cells,localRow)=>{
          const rowIndex = firstRow+localRow
          return <tr key={rowIndex}><th scope="row">{rowIndex+1}</th>{cells.map((cell,localColumn)=>{
            const columnIndex = firstColumn+localColumn
            const selected = row===rowIndex && column===columnIndex
            const address = headings[localColumn]+String(rowIndex+1)
            return <td key={columnIndex}>{readOnly ? <span className="csv-cell">{cell.value}</span> : selected && editing ?
              <textarea className="csv-cell-input" aria-label={t('csv.cell',{address})} autoFocus value={cell.value}
                onFocus={event => event.currentTarget.select()} onBlur={()=>setEditing(undefined)}
                onChange={event=>update(writeCsvCell(editing.source,editing.cell,event.target.value))}
                onKeyDown={event=>{
                  if (event.nativeEvent.isComposing || event.keyCode===229 ||
                    event.key!=='Escape' && (event.key!=='Enter' || event.shiftKey)) return
                  event.preventDefault()
                  goTo(rowIndex,columnIndex,true)
                }} /> :
              <button type="button" className="csv-cell" tabIndex={selected ? 0 : -1}
                aria-label={cell.value ? t('csv.cellValue',{address,value:cell.value.slice(0,160)}) : t('csv.cell',{address})}
                onKeyDown={event=>navigate(event,rowIndex,columnIndex)}
                onClick={()=>{
                  setPosition({row:rowIndex,column:columnIndex})
                  setEditing({source,cell})
                }}>{cell.value}</button>}</td>
          })}</tr>
        })}</tbody>
      </table>
    </div>
    <div className="csv-pages">
      <div className="button-row">
        <button type="button" className="icon-button" aria-label={t('csv.previousRows')} disabled={!firstRow}
          onClick={()=>goTo(firstRow-rowsPerPage,column)}><ChevronLeft size={16} /></button>
        <span className="muted" role="status">{t('csv.rows',{first:firstRow+1,last:lastRow,total:rows.length})}</span>
        <button type="button" className="icon-button" aria-label={t('csv.nextRows')} disabled={lastRow===rows.length}
          onClick={()=>goTo(lastRow,column)}><ChevronRight size={16} /></button>
      </div>
      <div className="button-row">
        <button type="button" className="icon-button" aria-label={t('csv.previousColumns')} disabled={!firstColumn}
          onClick={()=>goTo(row,firstColumn-columnsPerPage)}><ChevronLeft size={16} /></button>
        <span className="muted" role="status">{t('csv.columns',{first:headings[0],last:headings.at(-1),total:columns})}</span>
        <button type="button" className="icon-button" aria-label={t('csv.nextColumns')} disabled={lastColumn===columns}
          onClick={()=>goTo(row,lastColumn)}><ChevronRight size={16} /></button>
      </div>
    </div>
  </div>
}
