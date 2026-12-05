export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed'

export function readPreference(key: string) {
  try { return localStorage.getItem('godocs.workbench.' + key) } catch { return null }
}

export function writePreference(key: string, value: string) {
  try { localStorage.setItem('godocs.workbench.' + key,value) } catch { /* optional browser storage */ }
}
