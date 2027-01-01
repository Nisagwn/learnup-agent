// Uçtan uca testin sayfası: bahçe oyunu, giriş ekranı ve menü olmadan. Üretim paketine girmez.
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import '../src/index.css'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '../src/lib/theme'
import { BahceKapisi, BahceZiyareti } from '../src/screens/BahceKapisi'
import { BahceOyun } from '../src/screens/BahceOyun'
import { useBahce } from '../src/components/bahce-oyun/durum'
import * as kamera from '../src/components/bahce-oyun/kamera'

Object.assign(globalThis, { durum: useBahce, kamera })
createRoot(document.getElementById('kok')!).render(
  <ThemeProvider>
    <MemoryRouter initialEntries={[new URLSearchParams(location.search).get('yol') ?? '/bahce-oyun']}>
      <Routes>
        <Route path="bahce" element={<BahceKapisi />} />
        <Route path="bahce/:kod" element={<BahceZiyareti />} />
        <Route path="bahce-oyun" element={<BahceOyun />} />
      </Routes>
    </MemoryRouter>
    <Toaster position="top-center" />
  </ThemeProvider>,
)
