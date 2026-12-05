export const quickTools = [
  { id: 'docx-pdf', from: 'docx', route: '/convert' },
  { id: 'pdf-docx', from: 'pdf', route: '/convert' },
  { id: 'pptx-pdf', from: 'pptx', route: '/convert' },
  { id: 'xlsx-pdf', from: 'xlsx', route: '/convert' },
  { id: 'md-pdf', from: 'md', route: '/convert' },
  { id: 'pdf-merge', from: 'pdf', route: '/pdf' },
  { id: 'pdf-split', from: 'pdf', route: '/pdf' },
  { id: 'pdf-compress', from: 'pdf', route: '/pdf' },
] as const
