import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from './lib/auth'
import { ThemeProvider } from './lib/theme'
import { GecisliRouter } from './lib/gecis'
import App, { hazirla } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <GecisliRouter hazirla={hazirla}>
          <App />
        </GecisliRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
)
