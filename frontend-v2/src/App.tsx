import { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Routes, Route, Navigate, NavLink, useNavigate, useLocation, useOutlet,
} from 'react-router-dom'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Toaster } from 'sonner'
import { useAuth } from './lib/auth'
import { useTheme } from './lib/theme'
import { NAV_H } from './lib/layout'
import { cn } from './lib/cn'
import { useIsDesktop } from './lib/responsive'
import { rolBul, ROL_ADI, ROL_ANA_YOL, type Rol } from './lib/rol'
import { bahceOzetiSifirla, useBahceOzeti } from './lib/bahceOzet'
import { yolKaydet } from './lib/yon'
import { ekran, Bekleyis, type Ekran } from './lib/gecis'
import { onbellekSil } from './lib/onbellek'
import { ekranVerisi, ogrenciMi } from './lib/veriler'
import { NAV_ROL, NAV_AYRAC, baslikBul, type NavOgesi } from './lib/nav'
import { Icon, type IconName } from './ui'
import { MotionRoot, YakamozBackdrop } from './components/fx'
import { PingDot } from './components/ui'
import { RolGecidi, PanoIskeleti } from './components/RolGecidi'
import { OtomatikKatilim } from './components/OtomatikKatilim'
import { TipProvider } from './components/cekirdek'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Onboarding, turGerekli } from './components/Onboarding'
import { CommandPalette } from './components/CommandPalette'
import { DurtmeZili } from './components/DurtmeZili'
import { NotFound } from './screens/NotFound'
import Login, { YeniSifre } from './screens/Login'
import './screens/bugun.css' // menü stilleri de burada; ekranla birlikte geç yüklenirse menü yanıp söner

// Ambiyans yaprakları — kendi chunk'ında (lazy); yalnız masaüstü + hareket-serbest ortamda yüklenir.
const Ambiyans = lazy(() => import('./components/Ambiyans'))

// Tanıtım (landing) — kimliksiz kök; kendi chunk'ında. Yalnız react+router kullanır:
// three/recharts/katex/framer-motion ÇEKMEZ (animasyonları saf CSS — GOREV-023).
const Tanitim = ekran(() => import('./screens/Tanitim').then((m) => ({ default: m.Tanitim })))

/* ── Rota-bazlı code-split: her ekran kendi chunk'ında (ana bundle şişmez).
     Ekranlar adlandırılmış export kullanır → default'a eşlenir. ── */
const Bugun = ekran(() => import('./screens/Bugun').then((m) => ({ default: m.Bugun })))
const Konular = ekran(() => import('./screens/Konular').then((m) => ({ default: m.Konular })))
const Rota = ekran(() => import('./screens/Rota').then((m) => ({ default: m.Rota })))
const Kaptan = ekran(() => import('./screens/Kaptan').then((m) => ({ default: m.Kaptan })))
const Harita = ekran(() => import('./screens/Harita').then((m) => ({ default: m.Harita })))
const Ben = ekran(() => import('./screens/Ben').then((m) => ({ default: m.Ben })))
const Coz = ekran(() => import('./screens/Coz').then((m) => ({ default: m.Coz })))
/** Bahçem'in üstüne gelince oyunun kodu ve modelleri inmeye başlar. */
const bahceOnYukle = () => { void import('./screens/BahceKapisi').then((mod) => mod.bahceOnYukle()).catch(() => {}) }
const BahceKapisi = ekran(() => import('./screens/BahceKapisi').then((m) => ({ default: m.BahceKapisi })))
const BahceZiyareti = ekran(() => import('./screens/BahceKapisi').then((m) => ({ default: m.BahceZiyareti })))
const BahceOyun = ekran(() => import('./screens/BahceOyun').then((m) => ({ default: m.BahceOyun })))
const Odevler = ekran(() => import('./screens/Odevler').then((m) => ({ default: m.Odevler })))

/* ── Öğretmen paneli (yalnız teacher/admin chunk'ına düşer) ── */
const SinifPanosu = ekran(() => import('./screens/sinif/SinifPanosu').then((m) => ({ default: m.SinifPanosu })))
const SinifIsi = ekran(() => import('./screens/sinif/SinifIsi').then((m) => ({ default: m.SinifIsi })))
const OgrenciRontgeni = ekran(() => import('./screens/sinif/OgrenciRontgeni').then((m) => ({ default: m.OgrenciRontgeni })))
const OdevAtolyesi = ekran(() => import('./screens/sinif/OdevAtolyesi').then((m) => ({ default: m.OdevAtolyesi })))
const Karsilastir = ekran(() => import('./screens/sinif/Karsilastir').then((m) => ({ default: m.Karsilastir })))

/* ── Yönetim (yalnız admin chunk'ına düşer) ── */
const Kule = ekran(() => import('./screens/kule/Kule').then((m) => ({ default: m.Kule })))
const Kullanicilar = ekran(() => import('./screens/kule/Kullanicilar').then((m) => ({ default: m.Kullanicilar })))
const Siniflar = ekran(() => import('./screens/kule/Siniflar').then((m) => ({ default: m.Siniflar })))
const SoruHavuzu = ekran(() => import('./screens/kule/SoruHavuzu').then((m) => ({ default: m.SoruHavuzu })))
const OzgunlukBariyeri = ekran(() => import('./screens/kule/OzgunlukBariyeri').then((m) => ({ default: m.OzgunlukBariyeri })))
const Denetim = ekran(() => import('./screens/kule/Denetim').then((m) => ({ default: m.Denetim })))
const Ayarlar = ekran(() => import('./screens/kule/Ayarlar').then((m) => ({ default: m.Ayarlar })))

/** Adresin ekran kodu: geçişten önce ve menüde üstüne gelince iner. */
const KOD: [RegExp, Ekran][] = [
  [/^\/$/, Bugun], [/^\/konular/, Konular], [/^\/rota/, Rota], [/^\/kaptan/, Kaptan], [/^\/harita/, Harita], [/^\/ben/, Ben], [/^\/coz/, Coz],
  [/^\/odevler/, Odevler], [/^\/bahce(\/|$)/, BahceKapisi], [/^\/sinif$/, SinifPanosu], [/^\/sinif\/isi/, SinifIsi], [/^\/sinif\/ogrenci/, OgrenciRontgeni],
  [/^\/sinif\/odev/, OdevAtolyesi], [/^\/sinif\/karsilastir/, Karsilastir], [/^\/kule$/, Kule], [/^\/kule\/kullanicilar/, Kullanicilar],
  [/^\/kule\/siniflar/, Siniflar], [/^\/kule\/havuz/, SoruHavuzu], [/^\/kule\/ozgunluk/, OzgunlukBariyeri], [/^\/kule\/denetim/, Denetim], [/^\/kule\/ayarlar/, Ayarlar],
]
export const hazirla = (yol: string): Promise<unknown> => Promise.all([KOD.find(([k]) => k.test(yol))?.[1].onYukle(), ekranVerisi(yol)])

export default function App() {
  const { session, loading, sifreYenileniyor } = useAuth()
  const { theme } = useTheme()
  const loc = useLocation()
  const nav = useNavigate()

  /**
   * OTURUM KAPANDI → URL'yi giriş kapısına sabitle.
   *
   * Kimliksiz yüzey derin bağlantıyı KORUR (paylaşılan link girişten sonra açılsın diye)
   * ama ÇIKIŞ bunun istisnasıdır: öğrenci /ben'de çıkış yapınca URL /ben'de kalıyor,
   * ardından giren YÖNETİCİ doğrudan öğrenci profiline düşüyordu. Çıkışta yol sıfırlanır;
   * bir sonraki hesap kendi ana ekranından (AnaKapi rol kapısı) başlar.
   *
   * `replace`: geri tuşu kapanmış oturumun sayfasına dönmemeli.
   * Yalnız VAR→YOK geçişinde çalışır; ilk yüklemedeki "henüz oturum yok" hâli tetiklemez.
   */
  useEffect(() => { yolKaydet(loc.pathname + loc.search) }, [loc.pathname, loc.search])

  const oturumVardi = useRef(false)
  useEffect(() => {
    if (oturumVardi.current && !session) { bahceOzetiSifirla(); onbellekSil(); nav('/giris', { replace: true }) }
    oturumVardi.current = !!session
  }, [session, nav])

  // Rota başına sekme başlığı — profesyonel SaaS detayı.
  // baslikBul: /sinif/ogrenci/:id gibi dinamik rotalar önek eşleşmesiyle çözülür.
  useEffect(() => {
    // Kimliksiz yüzeyde (Tanıtım/Giriş) rota başlığı basılmaz: ziyaretçi "/"ta
    // "Bugün" gibi uygulama-içi bir ad değil, nötr ürün başlığını görür.
    const sayfa = session ? baslikBul(loc.pathname) : undefined
    document.title = sayfa ? `${sayfa} · LearnUp` : 'LearnUp — YKS Hazırlık'
  }, [loc.pathname, session])

  return (
    <>
      {/* Toast katmanı — Login dahil her yüzeyde kullanılabilir olsun diye kökte */}
      <Toaster
        position="top-center"
        theme={theme}
        gap={8}
        toastOptions={{
          className: 'glass-solid !rounded-xl !font-sans !text-[13px] !shadow-card',
        }}
      />
      {loading ? <Splash /> : !session ? (
        /* Kimliksiz yüzey: kök → Tanıtım (landing, GOREV-023); diğer TÜM yollar (derin
           bağlantılar dahil) Giriş'e düşer — URL korunur, girişten sonra hedef rota açılır.
           TEK İSTİSNA ÇIKIŞ: yukarıdaki oturum-kapandı effect'i yolu /giris'e sabitler,
           yoksa sonraki hesap önceki rolün sayfasına düşerdi.
           Tanıtımdaki CTA'lar /giris'e yönlendirir. */
        <Suspense fallback={<Splash />}>
          <Routes>
            <Route index element={<Tanitim />} />
            <Route path="*" element={<Login />} />
          </Routes>
        </Suspense>
      ) : sifreYenileniyor || loc.pathname === '/sifre' ? <YeniSifre /> : (
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<AnaKapi />} />

            {/* ── ÖĞRENCİ YÜZEYİ ── kişisel çalışma ekranları: öğretmen/yöneticide bu
                verilerin hiçbiri yok (navlarında da yoklar — nav.ts). Kapı OLMADIĞI için
                yer imi, geri tuşu ya da çıkış sonrası kalan URL yöneticiyi öğrenci
                ekranına düşürüyordu. Yetkisiz rol UYARI KARTI DEĞİL, kendi ana ekranını
                görür (`yonlendir`): burada bir ihlal yok, sayfa sadece o hesabın işi değil. */}
            <Route element={<RolGecidi izin={['student']} yonlendir />}>
              <Route path="konular" element={<Konular />} />
              <Route path="rota" element={<Rota />} />
              <Route path="kaptan" element={<Kaptan />} />
              <Route path="harita" element={<Harita />} />
              <Route path="bahce" element={<BahceKapisi />} />
              <Route path="bahce/:kod" element={<BahceZiyareti />} />
              <Route path="bahce-oyun" element={<BahceOyun />} />
              <Route path="odevler" element={<Odevler />} />
            </Route>

            {/* /ben öğretmende de var (NAV_OGRETMEN son sekmesi) — yalnız yönetim dışarıda;
                yöneticinin kendi hesabı /kule/ayarlar'da (ProfileMenu de bu çizgide). */}
            <Route element={<RolGecidi izin={['student', 'teacher']} yonlendir />}>
              <Route path="ben" element={<Ben />} />
            </Route>

            {/* ── SINIF YÜZEYİ ── kapı + sınıf verisi TEK layout route'ta: kontrol ve
                paylaşılan fetch alt-ağaç başına bir kez çalışır.
                Yönetici buraya KAPSAM SEÇEREK girer (/sinif?ogretmenId=…, 0025);
                kapsamsız gelirse RolGecidi "önce bir sınıf seç" ekranını gösterir. ── */}
            <Route path="sinif" element={<RolGecidi izin={['teacher', 'admin']} saglayici="sinif" />}>
              <Route index element={<SinifPanosu />} />
              <Route path="isi" element={<SinifIsi />} />
              <Route path="ogrenci/:ogrenciId" element={<OgrenciRontgeni />} />
              <Route path="odev" element={<OdevAtolyesi />} />
              <Route path="karsilastir" element={<Karsilastir />} />
            </Route>

            {/* ── YÖNETİM ── */}
            <Route path="kule" element={<RolGecidi izin={['admin']} />}>
              <Route index element={<Kule />} />
              <Route path="kullanicilar" element={<Kullanicilar />} />
              <Route path="siniflar" element={<Siniflar />} />
              <Route path="havuz" element={<SoruHavuzu />} />
              <Route path="ozgunluk" element={<OzgunlukBariyeri />} />
              <Route path="denetim" element={<Denetim />} />
              <Route path="ayarlar" element={<Ayarlar />} />
            </Route>

            {/* Kimlikli kullanıcı /giris'te kalmaz: girişten hemen sonra (veya elle
                gelirse) köke — AnaKapi rol yönlendirmesine — düşer. NotFound değil:
                tanıtım CTA'sından gelen oturum bu yolda oturum açar. */}
            <Route path="giris" element={<Navigate to="/" replace />} />

            {/* Bilinmeyen rota: NotFound — kabuk İÇİNDE (nav kaybolmaz) */}
            <Route path="*" element={<NotFound />} />
          </Route>
          {/* Odak modu — nav yok, blob yok, tam ekran. Hata sınırı: soru çözüm ekranı
              çökerse diğer rotalar sağlam kalmalı. Öğrenci yüzeyi: buraya YALNIZ öğrenci
              akışlarından gelinir (Bugün/Rota/Harita/Konular/Koç); öğretmenin karşılığı
              Ödev Atölyesi'dir (OgrenciRontgeni.tsx:216). */}
          <Route path="coz" element={<RolGecidi izin={['student']} yonlendir />}>
            <Route index element={
              <ErrorBoundary>
                <Bekleyis><Coz /></Bekleyis>
              </ErrorBoundary>
            } />
          </Route>
        </Routes>
      )}
    </>
  )
}

/**
 * Kök rota rol kapısı: öğretmen `/sinif`e, yönetici `/kule`ye iner; öğrenci Bugün'ü görür.
 *
 * `profilYukleniyor` iken YÖNLENDİRME YOK — profil gelmeden rol "student" görünür ve
 * öğretmen bir an Bugün ekranını görüp sonra sıçrardı.
 */
function AnaKapi() {
  const { profile, profilYukleniyor } = useAuth()
  if (profilYukleniyor) return <PanoIskeleti sutun={2} />
  const rol = rolBul(profile)
  // Öğrencinin ana yolu köktür (ROL_ANA_YOL.student === '/') — kendine yönlendirme olmaz,
  // ekran doğrudan basılır. Diğer roller kendi paneline iner.
  if (rol !== 'student') return <Navigate to={ROL_ANA_YOL[rol]} replace />
  return <Bugun />
}

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center" style={{ background: 'var(--page-bg)' }}>
      <img src="/ikon/ikon-192.png?v=1" alt="Yükleniyor" width={84} height={84} className="rounded-[22px] motion-safe:animate-pulse" />
    </div>
  )
}

function Shell() {
  const loc = useLocation()
  const outlet = useOutlet()
  const isDesktop = useIsDesktop()
  const { profile, profilYukleniyor } = useAuth()
  const rol = rolBul(profile)
  const [tur, setTur] = useState(turGerekli)
  useEffect(() => { ogrenciMi(!profilYukleniyor && rol === 'student') }, [profilYukleniyor, rol])
  // Boş kalınan ilk anda öğrencinin sık gittiği ekranların kodu iner; ilk tıklama da beklemez.
  useEffect(() => {
    if (profilYukleniyor || rol !== 'student') return
    const t = setTimeout(() => { void [Konular, Coz, Rota, Kaptan, Harita, Ben].reduce((s: Promise<unknown>, e) => s.then(() => e.onYukle()).catch(() => {}), Promise.resolve()) }, 1500)
    return () => clearTimeout(t)
  }, [profilYukleniyor, rol])
  // Oyun alt kenarı kendisi kullanıyor; orada üst menü kalır.
  const altMenu = !profilYukleniyor && !/^\/bahce/.test(loc.pathname)
  const hareketSerbest =
    typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return (
    <MotionRoot>
      <TipProvider>
      <div className={cn('min-h-screen font-sans', altMenu && 'alt-menulu')} style={{ color: 'var(--metin1)' }}>
        <YakamozBackdrop />
        {isDesktop && hareketSerbest && (
          <Suspense fallback={null}><Ambiyans /></Suspense>
        )}
        <TopBar />
        {altMenu && <AltMenu rol={rol} />}
        <main style={{ paddingTop: NAV_H }}>
          {/* sifirlaAnahtari: rota değişince sınır kendini temizler — yoksa bir kez çöken
              ekran, kullanıcı başka sayfaya geçse bile hata ekranını orada tutuyordu. */}
          <ErrorBoundary sifirlaAnahtari={loc.pathname}>
            <Bekleyis>{outlet}</Bekleyis>
          </ErrorBoundary>
        </main>
        {/* İlk giriş turu — localStorage bayrağıyla bir kez. YALNIZ ÖĞRENCİ:
            tur /coz, /rota, /bahce gibi öğretmende olmayan ekranları anlatıyor.
            ⚠️ `profilYukleniyor` BEKLENİR: RolGecidi ve AnaKapi bekliyordu, Shell beklemiyordu
            ve `rolBul(null)` güvenli varsayılan olarak 'student' dönüyor. Yeni kaydolan bir
            öğretmen ilk girişinde, profil satırı gelene kadarki pencerede tam ekran onboarding
            görüyordu; "Sınava başla"ya basınca RolGecidi onu geri atıyor ama localStorage'a
            'tamam' yazılmış oluyordu — yani aynı cihazdaki gerçek öğrenci turu HİÇ görmüyordu. */}
        {!profilYukleniyor && rol === 'student' && tur && <Onboarding onKapat={() => setTur(false)} />}
        {/* ⌘K / Ctrl+K komut paleti */}
        <CommandPalette />
        {/* Kayıtta girilen sınıf kodunu ilk girişte uygular (görsel çıktısı yok) */}
        <OtomatikKatilim />
      </div>
      </TipProvider>
    </MotionRoot>
  )
}

/** Rolün sekmeleri. Ödevler yalnız öğretmeni atanmış ÖĞRENCİDE görünür (teacher_id rol değildir). */
function navListesi(rol: Rol, ogretmeniVar: boolean): NavOgesi[] {
  const taban = NAV_ROL[rol]
  return rol === 'student' && ogretmeniVar
    ? [...taban, { to: '/odevler', label: 'Ödevler', icon: 'book' }]
    : taban
}

// ── Üst navigasyon (FİDAN cam kabuk) ────────────────────────────────────────
function TopBar() {
  const { theme, toggle } = useTheme()
  const azalt = useReducedMotion()
  const { profile } = useAuth()
  const rol = rolBul(profile)
  const navOgeleri = navListesi(rol, !!profile?.teacher_id)
  const ayrac = NAV_AYRAC[rol]
  // Öğrencinin Bugün, Konular, Analizler, Plan, Koç, Profil ve Ödevler ekranları kendi zeminiyle başlar: menü onun üstünde saydam durur, kaydırınca zemin alır.
  const yol = useLocation().pathname
  const gece = yol === '/harita' // Analizler her temada gece gökyüzüdür
  const sahne = yol === '/ben' || rol === 'student' && (yol === '/' || gece || yol === '/konular' || yol === '/rota' || yol === '/kaptan' || yol === '/odevler')
  const [kaydi, setKaydi] = useState(false)
  useEffect(() => {
    if (!sahne) return
    const bak = () => setKaydi(window.scrollY > 24)
    bak()
    window.addEventListener('scroll', bak, { passive: true })
    return () => window.removeEventListener('scroll', bak)
  }, [sahne])
  return (
    <header className={cn('glass fixed inset-x-0 top-0 z-50 rounded-none border-x-0 border-t-0', 'kb-sahne', !sahne && 'pano', sahne && gece && 'gece', sahne && yol === '/rota' && 'plan', sahne && yol === '/kaptan' && 'aksam', sahne && yol === '/ben' && 'duvar', sahne && yol === '/odevler' && 'mercan', sahne && kaydi && 'kaydi')} style={{ height: NAV_H }}>
      <div className="mx-auto flex h-full max-w-[1400px] items-center gap-4 px-[clamp(14px,4vw,28px)]">
        <KabukStil />
        <Brand />
        {rol !== 'student' && (
          <span className="hidden shrink-0 text-[13px] font-semibold text-[#ffd27a] min-[1360px]:inline">{rol === 'admin' ? 'Yönetici' : ROL_ADI[rol]}</span>
        )}
        {/* Dar ekranda pill'ler yatay kayar; kenar fade'i taşmayı yumuşatır */}
        <nav
          className="flex flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
          style={{ maskImage: 'linear-gradient(90deg, black 92%, transparent)' }}
        >
          {navOgeleri.map((item, i) => (
            <Fragment key={item.to}>
              {/* Yönetimde "Kule" grubu ile "Sınıf" grubunu ayıran ince çizgi (Arsiv.tsx:153 deyimi) */}
              {i === ayrac && <span className="mx-1 h-5 w-px shrink-0" style={{ background: 'var(--cam-kenar)' }} />}
              <NavPill item={item} />
            </Fragment>
          ))}
        </nav>
        {rol === 'student' && <DurtmeZili />}
        <button
          onClick={toggle}
          title={theme === 'light' ? 'Koyu tema' : 'Açık tema'}
          className="kb-ikonbtn grid size-9 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg transition-colors"
        >
          {/* Güneş↔ay devri — tema her değiştiğinde ikon yuvarlanarak gelir (hareket-azalt'ta düz geçiş) */}
          <AnimatePresence mode="wait" initial={false}>
            <m.span
              key={theme}
              initial={azalt ? false : { rotate: -100, opacity: 0, scale: 0.6 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={azalt ? { opacity: 0 } : { rotate: 100, opacity: 0, scale: 0.6 }}
              transition={{ duration: azalt ? 0 : 0.28, ease: 'easeOut' }}
              className="grid place-items-center"
            >
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} color="currentColor" />
            </m.span>
          </AnimatePresence>
        </button>
        <ProfileMenu />
      </div>
    </header>
  )
}

/** Telefonda öğrencinin bütün ekranları parmağının altında; geniş ekranda CSS gizler. */
/** Telefonda alt menü: her gün girilen beş ekran. Kalanlar (ALTTA_YOK) profil menüsünde durur. */
const ALTTA_YOK = ['/harita', '/odevler', '/ben', '/kule/ozgunluk', '/kule/denetim']
function AltMenu({ rol }: { rol: Rol }) {
  return (
    <nav className="alt-menu" aria-label="Ekranlar">
      {NAV_ROL[rol].filter((o) => rol === 'teacher' || !ALTTA_YOK.includes(o.to)).map((o) => (
        <NavLink key={o.to} to={o.to} end={o.end} onPointerDown={() => void hazirla(o.to).catch(() => {})}><Icon name={o.icon} size={22} color="currentColor" />{o.label === 'Ödev Atölyesi' ? 'Ödev' : o.label}</NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <NavLink to="/" className="flex shrink-0 items-center gap-2.5 no-underline">
      <img src="/ikon/ikon-192.png?v=1" alt="" width={34} height={34} className="shrink-0 rounded-[9px]" />
      {/* FİDAN marka gradyanı — orman→yaprak; bg-clip-text + text-transparent harfleri maskeler. */}
      <span
        className="kb-ad lu-hide-narrow bg-clip-text font-display text-lg font-bold tracking-tight text-transparent"
        style={{ backgroundImage: 'linear-gradient(90deg, var(--vurgu), var(--yaprak))' }}
      >
        LearnUp
      </span>
    </NavLink>
  )
}

function NavPill({ item }: { item: NavOgesi }) {
  // Bahçem: susayan ağaç sayısı. Yalnız öğrenci navında var, istek de yalnız orada atılır.
  const ozet = useBahceOzeti(item.to === '/bahce')
  const susuz = ozet?.acik ? ozet.susuz : 0
  // İmleç gelince kod ve veri yola çıkar; tıklandığında çoğu zaman hazırdır.
  const onden = () => { if (item.to === '/bahce') { if (ozet?.acik) bahceOnYukle() } else void hazirla(item.to).catch(() => {}) }
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onPointerEnter={onden}
      onFocus={onden}
      className={({ isActive }) => cn(
        'kb-pill relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5',
        'font-display text-[13px] font-semibold no-underline transition-colors duration-150',
        isActive && 'kb-aktif',
      )}
    >
      {({ isActive }) => (
        <>
          <Icon name={item.icon} size={16} color="currentColor" strokeWidth={isActive ? 2 : 1.7} />
          {item.label}
          {susuz > 0 && (
            <span className="kb-susuz" title={susuz === 1 ? '1 ağacın susadı' : `${susuz} ağacın susadı`}>
              <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden><path d="M12 2.5C8 8 5 11.6 5 15.2a7 7 0 0 0 14 0C19 11.6 16 8 12 2.5Z" fill="currentColor" /></svg>
              {susuz}<span className="sr-only"> ağacın susadı</span>
            </span>
          )}
          {/* Aktif alt filiz çizgisi — pill'in altında ince yaprak vurgusu */}
          {isActive && (
            <m.span
              layoutId="nav-isik"
              aria-hidden
              className="absolute -bottom-px left-3 right-3 h-px rounded-full"
              style={{ background: 'linear-gradient(90deg, transparent, var(--yaprak), transparent)' }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            />
          )}
        </>
      )}
    </NavLink>
  )
}

function ProfileMenu() {
  const nav = useNavigate()
  const { profile, user, signOut } = useAuth()
  const rol = rolBul(profile)
  const ham = profile?.name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Öğrenci'
  const ad = ham.split(' ').map((w: string) => w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : w).join(' ')
  const [open, setOpen] = useState(false)
  const azalt = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const kapat = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', kapat)
    return () => document.removeEventListener('mousedown', kapat)
  }, [])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`${ad}, profil menüsü`} aria-expanded={open}
        className="kb-profil glass-solid flex cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors"
      >
        {/* Avatar + canlı durum halkası. PingDot sayfada TEK (ping bütçesi). */}
        <span className="relative shrink-0">
          <span
            className="grid size-7 place-items-center rounded-full font-display text-xs font-bold text-white"
            style={{ background: '#2f6b4f' }}
          >
            {ad.charAt(0).toUpperCase()}
          </span>
          <PingDot className="absolute -bottom-px -right-px rounded-full ring-2 ring-white/90 dark:ring-[#121C15]" />
        </span>
        <span className="lu-hide-narrow max-w-28 truncate font-display text-[13px] font-semibold" style={{ color: 'var(--metin1)' }}>{ad}</span>
        <Icon name="chevronDown" size={13} color="var(--metin3)" />
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            initial={azalt ? false : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={azalt ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: azalt ? 0 : 0.16 }}
            className="kb-acilir absolute right-0 top-11 z-60 min-w-48 overflow-hidden rounded-xl shadow-card"
          >
            <div className="border-b px-3.5 py-3" style={{ borderColor: 'var(--cam-kenar)' }}>
              <div className="truncate font-display text-[13px] font-semibold" style={{ color: 'var(--metin1)' }}>{ad}</div>
              <div className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--metin3)' }}>{user?.email}</div>
              {rol !== 'student' && (
                <div className="mt-1 text-[13px]" style={{ color: 'var(--metin3)' }}>{rol === 'admin' ? 'Yönetici' : ROL_ADI[rol]}</div>
              )}
            </div>
            {/* "Profilim" YALNIZ öğrencide: /ben rozet, lig, günlük görev ve bahçe
                ekonomisi ekranıdır — yöneticide bu verilerin hiçbiri yok, sekme
                boş bir öğrenci profiline götürüyordu. */}
            {/* Analizler ve Ödevler geniş ekranda üst menüde; telefonda alt menüye sığmadığı için burada. */}
            {rol !== 'teacher' && navListesi(rol, !!profile?.teacher_id).filter((o) => o.to !== '/ben' && ALTTA_YOK.includes(o.to)).map((o) => (
              <MenuItem key={o.to} icon={o.icon} label={o.label} darEkran onClick={() => { setOpen(false); nav(o.to) }} />
            ))}
            {rol === 'student' && (
              <MenuItem icon="chart" label="Profilim" onClick={() => { setOpen(false); nav('/ben') }} />
            )}
            <MenuItem icon="close" label="Çıkış yap" danger onClick={() => { setOpen(false); signOut() }} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function MenuItem({ icon, label, onClick, danger, darEkran }: {
  icon: IconName; label: string; onClick: () => void; danger?: boolean; darEkran?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors',
        danger ? 'kb-menu-danger' : 'kb-menu-item', 'kb-menu-satir', darEkran && 'yalniz-dar',
      )}
    >
      <Icon name={icon} size={15} color="currentColor" />
      {label}
    </button>
  )
}

/** Kabuk (TopBar) FİDAN sınıfları — hover/aktif durumları CSS değişkenleriyle (inline :hover olmaz). */
function KabukStil() {
  return (
    <style>{`
      .kb-ikonbtn { color: var(--metin3); }
      .kb-ikonbtn:hover { background: var(--ic); color: var(--metin1); }
      .kb-pill { color: var(--metin3); border-color: transparent; }
      .kb-susuz { display: inline-flex; align-items: center; gap: 2px; margin-left: 1px; color: #23718f; font-weight: 800; font-size: 12.5px; }
      .dark .kb-susuz { color: #8fd6f2; }
      .kb-pill:hover { background: var(--ic); color: var(--metin1); }
      .kb-pill.kb-aktif { border-color: color-mix(in srgb, var(--vurgu) 28%, transparent); background: color-mix(in srgb, var(--yaprak) 12%, transparent); color: var(--vurgu); }
      .kb-profil:hover { border-color: color-mix(in srgb, var(--yaprak) 35%, transparent); }
      .kb-menu-item { color: var(--metin2); }
      .kb-menu-item:hover { background: var(--ic); color: var(--metin1); }
      .kb-menu-danger { color: var(--yanlis); }
      .kb-menu-danger:hover { background: color-mix(in srgb, var(--yanlis) 10%, transparent); }
    `}</style>
  )
}
