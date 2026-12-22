// Uçtan uca testin sayfası: bahçe oyunu, giriş ekranı ve menü olmadan. Üretim paketine girmez.
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import '../src/index.css'
import { BahceOyun } from '../src/screens/BahceOyun'
import { useBahce } from '../src/components/bahce-oyun/durum'
import * as kamera from '../src/components/bahce-oyun/kamera'

Object.assign(globalThis, { durum: useBahce, kamera })
createRoot(document.getElementById('kok')!).render(<><BahceOyun /><Toaster /></>)
