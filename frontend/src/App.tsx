import { LockKeyhole } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter } from 'react-router'
import { Alert, Loading } from './components/common'
import { CompetitionAttribution } from './components/CompetitionAttribution'
import { WorkspaceProvider } from './contexts/WorkspaceProvider'
import { Workbench } from './features/workbench/Workbench'
import { errorCode, http } from './services/api'
import type { Auth } from './services/api'

export type Theme = 'system' | 'light' | 'dark'

function initialTheme(): Theme {
  try {
    const theme = localStorage.getItem('godocs.theme')
    if (theme === 'dark' || theme === 'light') return theme
  } catch { /* use system theme */ }
  return 'system'
}

export default function App() {
  const { t } = useTranslation()
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [auth, setAuth] = useState<Auth>()
  const [error, setError] = useState<string>()
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    function update() {
      document.documentElement.dataset.theme = theme === 'system' ? media.matches ? 'dark' : 'light' : theme
    }
    update()
    media.addEventListener('change', update)
    try { localStorage.setItem('godocs.theme', theme) } catch { /* storage is optional */ }
    return () => media.removeEventListener('change', update)
  }, [theme])

  useEffect(() => {
    void http.get<Auth>('/auth').then(({data}) => setAuth(data)).catch((cause: unknown) => setError(errorCode(cause)))
    const handle = http.interceptors.response.use(undefined, (cause: unknown) => {
      if (errorCode(cause) === 'unauthorized') setAuth(previous => previous && { ...previous, authenticated: false })
      return Promise.reject(cause)
    })
    return () => http.interceptors.response.eject(handle)
  }, [])

  async function login(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(undefined)
    try {
      setAuth((await http.post<Auth>('/auth/login', {password})).data)
      setPassword('')
    } catch (cause) { setError(errorCode(cause)) } finally { setPending(false) }
  }

  async function logout() {
    try {
      await http.post('/auth/logout')
      setError(undefined)
      setAuth({required:true, authenticated:false})
    } catch (cause) { setError(errorCode(cause)) }
  }

  if (!auth) return <main className="access"><Alert code={error} />{error ? <button onClick={() => window.location.reload()}>{t('retry')}</button> : <Loading />}</main>
  if (auth.required && !auth.authenticated) return <main className="access access-login">
    <form className="panel access-panel" onSubmit={login}>
      <div className="tool-icon green"><LockKeyhole size={22} /></div>
      <h1>{t('auth.title')}</h1>
      <p className="muted">{t('auth.description')}</p>
      <label>{t('password')}<input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
      <Alert code={error} />
      <button className="primary" disabled={pending}>{t('auth.login')}</button>
    </form>
    <footer className="access-competition">
      <CompetitionAttribution/>
    </footer>
  </main>
  return <WorkspaceProvider><BrowserRouter><Workbench theme={theme} setTheme={setTheme} logout={auth.required ? logout : undefined} /></BrowserRouter></WorkspaceProvider>
}
