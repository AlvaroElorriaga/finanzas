import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { StoreProvider } from './data/store'
import { applyPrivacy } from './lib/privacy'
import { applyTheme } from './lib/theme'
import './styles.css'

applyTheme()
applyPrivacy()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
)
