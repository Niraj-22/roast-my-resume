import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Theme } from '@astryxdesign/core/theme'
import { pencilTheme } from './theme/pencil.js'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme theme={pencilTheme} mode="light">
      <App />
    </Theme>
  </StrictMode>,
)
