import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/fonts.css'
import './styles/base.css'
import './styles/intro.css'
import './styles/player.css'
import './styles/ending.css'
import './styles/dialog.css'
import './styles/features.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
