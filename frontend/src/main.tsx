import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Theme } from '@astryxdesign/core/theme'
import { clubTheme } from './theme/club.js'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme theme={clubTheme} mode="dark">
      <App />
    </Theme>
  </StrictMode>,
)
