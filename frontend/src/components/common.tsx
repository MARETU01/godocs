import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, File, FileImage, FileSpreadsheet, FileText, Folder, LoaderCircle, Presentation, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Operation } from '../services/api'

export function CloseableDialog({ title, description, children, close }: { title: string; description?: string; children: ReactNode; close: () => void }) {
  const { t } = useTranslation()
  return <Dialog.Root open onOpenChange={open => { if (!open) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog">
        <Dialog.Title>{title}</Dialog.Title>
        {description ? <Dialog.Description>{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
        <Dialog.Close className="icon-button dialog-close" aria-label={t('close')}><X size={20} /></Dialog.Close>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function Alert({ code }: { code?: string }) {
  const { t } = useTranslation()
  return code ? <p className="notice error" role="alert"><AlertCircle size={17} />{t('error.' + code, { defaultValue: t('error.internal') })}</p> : null
}

export function Loading() {
  const { t } = useTranslation()
  return <div className="loading" role="status"><LoaderCircle className="spin" size={19} />{t('loading')}</div>
}

export function FileIcon({ format, size = 20 }: { format?: string; size?: number }) {
  if (!format) return <Folder size={size} />
  if (['png', 'jpg', 'jpeg', 'webp', 'tiff', 'tif'].includes(format)) return <FileImage size={size} />
  if (['xlsx', 'xls', 'ods', 'csv', 'tsv'].includes(format)) return <FileSpreadsheet size={size} />
  if (['pptx', 'ppt', 'odp'].includes(format)) return <Presentation size={size} />
  if (format === 'pdf') return <File size={size} />
  return <FileText size={size} />
}

export function useOperationLabel() {
  const { t } = useTranslation()
  return (op: Operation | string) => {
    const id = typeof op === 'string' ? op : op.id
    const [from, to] = id.split('-')
    return t('operation.' + id, { defaultValue: t('operation.generic', { from: from?.toUpperCase(), to: to?.toUpperCase() }) })
  }
}
