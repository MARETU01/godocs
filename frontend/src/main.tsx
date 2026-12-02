import { createRoot } from 'react-dom/client'
import App from './App'
import { i18nReady } from './i18n'
import './styles/global.css'

const root = document.getElementById('root')
if (root) void i18nReady.then(() => createRoot(root).render(<App />))
