import { lazy, Suspense, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Router, UNSAFE_createBrowserHistory as gecmisKur } from 'react-router-dom'

/*
 * EKRAN GEÇİŞİ: eski ekran, yenisi HAZIR olana kadar yerinde durur, sonra ikisi birbirine karışır
 * (tarayıcının View Transitions özelliği; desteklemeyen tarayıcıda geçişsiz ama yine boşluksuz).
 * Önceden eski ekran önce siliniyor, kod ve veri ondan sonra geliyordu: her tıklamada yarım
 * saniyeyi aşan boş ekran.
 */
type Yuklenen = Promise<{ default: ComponentType<any> }>
export type Ekran = ComponentType<any> & { onYukle: () => Promise<unknown> }

/** React.lazy gibi, ama kodu önden inmişse bekleme görüntüsü hiç çizilmez. */
export function ekran(yukle: () => Yuklenen): Ekran {
  let hazir: ComponentType<any> | null = null
  const onYukle = () => yukle().then((m) => { hazir = m.default; return m })
  const Tembel = lazy(onYukle)
  const E = (p: any) => {
    const [C] = useState<ComponentType<any>>(() => hazir ?? Tembel)
    return <C {...p} />
  }
  return Object.assign(E, { onYukle })
}

const EN_COK_BEKLE = 450
const ekranAdi = (yol: string) => (/^\/konular/.test(yol) ? yol : yol.split('?')[0])
const oyun = (yol: string) => /^\/bahce/.test(yol)

/** `hazirla(yol)`: o ekranın kodunu indirir. Uzarsa geçiş yine de başlar. */
export function GecisliRouter({ hazirla, children }: { hazirla: (yol: string) => Promise<unknown>; children: ReactNode }) {
  const [gecmis] = useState(() => gecmisKur({ v5Compat: true }))
  const [d, setD] = useState({ action: gecmis.action, location: gecmis.location })
  const sira = useRef(0)
  const suanki = useRef(gecmis.location.pathname + gecmis.location.search)

  useLayoutEffect(() => gecmis.listen(({ action, location }: { action: any; location: any }) => {
    const no = ++sira.current, eski = suanki.current, yeni = location.pathname + location.search
    const degisti = ekranAdi(eski) !== ekranAdi(yeni)
    const uygula = () => {
      if (no !== sira.current) return // bu sırada başka yere gidildi
      suanki.current = yeni
      flushSync(() => setD({ action, location }))
      // Yeni ekran baştan başlar. Eski ekran kaybolmadan kaydırılırsa gözün önünde zıplardı.
      if (degisti && action === 'PUSH') window.scrollTo({ top: 0, behavior: 'instant' })
    }
    // Yönlendirme ve ekran içi süzgeç değişimi geçişsiz.
    if (!degisti || action === 'REPLACE') { queueMicrotask(uygula); return }
    void Promise.race([hazirla(location.pathname).catch(() => {}), new Promise((r) => setTimeout(r, EN_COK_BEKLE))]).then(() => {
      if (no !== sira.current) return
      const azalt = matchMedia('(prefers-reduced-motion: reduce)').matches
      const bas = (document as any).startViewTransition?.bind(document)
      // Oyun sahnesinin görüntüsünü almak kareleri durdurur; oraya ve oradan doğrudan geçilir.
      if (!bas || azalt || document.hidden || oyun(eski) || oyun(yeni)) { uygula(); return }
      // Zemin (Zemin.tsx) geçişe girmez, altta kendi kayar; karışan yalnız ekranın içeriğidir.
      // Eski içerik, kaydırma başa dönse de gözün gördüğü yerde kalarak silinir.
      const kay = scrollY
      const kok = document.documentElement.classList
      kok.add('geciyor')
      const g = bas(() => { uygula(); document.documentElement.style.setProperty('--gec-kay', `${scrollY - kay}px`) })
      g.ready?.catch(() => {}); g.finished?.catch(() => {}).then(() => { if (no === sira.current) kok.remove('geciyor') })
    })
  }), [gecmis, hazirla])

  return <Router location={d.location} navigationType={d.action} navigator={gecmis}>{children}</Router>
}

/** Kodu ilk kez inen ekranın bekleyişi: kısa sürerse hiç görünmez. */
export const Bekleyis = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<div className="gec-bekle acik-zemin" role="status" aria-label="Yükleniyor"><i /></div>}>{children}</Suspense>
)
