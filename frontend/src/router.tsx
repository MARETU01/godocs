import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Theme } from './App'
import { Loading } from './components/common'
import { RootLayout } from './layouts/RootLayout'
import Home from './pages/Home'

const Documents = lazy(() => import('./pages/Documents'))
const Editor = lazy(() => import('./pages/Editor'))
const Tools = lazy(() => import('./pages/Tools'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Settings = lazy(() => import('./pages/Settings'))

export function AppRoutes({ theme, setTheme, logout }: { theme: Theme; setTheme: (value: Theme) => void; logout?: () => void }) {
  const { t } = useTranslation()
  return <Suspense fallback={<Loading />}><Routes>
    <Route element={<RootLayout logout={logout} />}>
      <Route index element={<Home />} />
      <Route path="documents" element={<Documents />} />
      <Route path="editor/:id" element={<Editor />} />
      <Route path="office-editor/:id" element={<Editor office />} />
      <Route path="convert" element={<Tools key="convert" mode="convert" />} />
      <Route path="pdf" element={<Tools key="pdf" mode="pdf" />} />
      <Route path="ocr" element={<Tools key="ocr" mode="ocr" />} />
      <Route path="tasks" element={<Tasks />} />
      <Route path="settings" element={<Settings theme={theme} setTheme={setTheme} />} />
      <Route path="*" element={<section className="panel"><h1>{t('error.notFound')}</h1><Link to="/">{t('nav.home')}</Link></section>} />
    </Route>
  </Routes></Suspense>
}
