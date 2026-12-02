import { ArrowLeftRight, ClipboardList, FileStack, House, ScanText, Settings2 } from 'lucide-react'

export const navigation = [
  { path: '/', key: 'home', icon: House },
  { path: '/documents', key: 'documents', icon: FileStack },
  { path: '/convert', key: 'convert', icon: ArrowLeftRight },
  { path: '/pdf', key: 'pdf', icon: FileStack },
  { path: '/ocr', key: 'ocr', icon: ScanText },
  { path: '/tasks', key: 'tasks', icon: ClipboardList },
  { path: '/settings', key: 'settings', icon: Settings2 },
] as const

export const quickTools = [
  { id: 'docx-pdf', from: 'docx', color: 'blue', route: '/convert' },
  { id: 'pdf-docx', from: 'pdf', color: 'red', route: '/convert' },
  { id: 'pptx-pdf', from: 'pptx', color: 'orange', route: '/convert' },
  { id: 'xlsx-pdf', from: 'xlsx', color: 'green', route: '/convert' },
  { id: 'md-pdf', from: 'md', color: 'violet', route: '/convert' },
  { id: 'pdf-merge', from: 'pdf', color: 'orange', route: '/pdf' },
  { id: 'pdf-split', from: 'pdf', color: 'blue', route: '/pdf' },
  { id: 'pdf-compress', from: 'pdf', color: 'green', route: '/pdf' },
] as const
