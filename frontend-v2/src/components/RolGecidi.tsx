import type { ReactNode } from 'react'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { rolBul, ROL_ADI, ROL_ANA_YOL, type Rol } from '../lib/rol'
import { Durum } from './Durum'
import { Masa } from './masa'
import { SinifSaglayici } from '../lib/sinif'
import { kapsamOku } from '../lib/sinif-kapsam'
import { VekilSerit } from './VekilSerit'
import './pano.css'

/** Ortak sayfa: üstte bahçenin önünde başlık (`PanoBas`), altında çalışma masası (`Masa`). */
export function Sayfa({ children }: { children: ReactNode }) {
  return <div className="pn-govde">{children}</div>
}

/** Panelin bekleyişi: gelecek ekranla aynı yerleşim, yazı yerine soluk şeritler. */
export function PanoIskeleti({ sutun = 2 }: { sutun?: 1 | 2 }) {
  const satirlar = (n: number) => (
    <div className="pn-kart">
      <div className="pn-iskelet" style={{ width: 180, height: 22, marginBottom: 20 }} />
      {Array.from({ length: n }, (_, i) => <div key={i} className="pn-iskelet" style={{ height: 40, marginTop: 10 }} />)}
    </div>
  )
  return (
    <Sayfa>
      <div role="status" aria-label="Yükleniyor">
        <div className="pn-bas">
          <div>
            <div className="pn-iskelet" style={{ width: 'min(420px, 80%)', height: 44 }} />
            <div className="pn-iskelet" style={{ width: 'min(300px, 60%)', height: 18, marginTop: 14 }} />
          </div>
        </div>
        <Masa>
          <div className={sutun === 2 ? 'pn-iki' : undefined}>
            {satirlar(6)}
            {sutun === 2 && satirlar(4)}
          </div>
        </Masa>
      </div>
    </Sayfa>
  )
}

/**
 * Yetki reddi — SESSİZ REDIRECT DEĞİL.
 *
 * Yer imi olan ya da eski bir link tıklayan öğretmen, ana sayfaya fırlatılırsa
 * "uygulama bozuldu" sanır. Açıkça söylemek hem dürüst hem daha az destek talebi.
 */
function YetkiYok({ rol }: { rol: Rol }) {
  const nav = useNavigate()
  return (
    <div className="ekran-ust">
      <Durum
        baslik="Bu sayfa sana kapalı."
        soz={`Burası öğretmen ve yönetici hesapları için. Hesabın ${ROL_ADI[rol]} olarak görünüyor. Yanlışsa okul yöneticinle görüş.`}
        eylem="Ana sayfana dön"
        yap={() => { void nav(ROL_ANA_YOL[rol]) }}
      />
    </div>
  )
}

/**
 * ROL KAPISI — layout route olarak kullanılır, ekran başına değil.
 *
 * Böylece hem kontrol hem paylaşılan sınıf verisi alt-ağaç başına BİR KEZ çalışır
 * (/sinif → /sinif/ogrenci/:id → /sinif gezinmesinde roster yeniden çekilmez).
 *
 * ⚠️ ÜÇ HÂL, İKİSİ DEĞİL. `profilYukleniyor` iken YÖNLENDİRME YOK: profil satırı
 * gelmeden rol "student" görünür ve her sert yenilemede 403 yanıp söner. Bekleme
 * hâlinin varlığı bu panelin en kritik detayı.
 *
 * ⚠️ `yonlendir` — YETKİSİZ ROL İÇİN İKİ AYRI DOĞRU CEVAP VAR:
 *   · Kapalı bir yüzeye (öğretmen/yönetim) izinsiz gelen → `YetkiYok` kartı. Yer imi
 *     ya da eski link tıklayan kullanıcıyı sessizce fırlatmak "uygulama bozuldu"
 *     hissi verir; açıkça söylemek daha dürüst.
 *   · ÖĞRENCİ yüzeyine gelen öğretmen/yönetici → KENDİ ana ekranına yönlendirme.
 *     Burada bir "erişim ihlali" yok: yalnız hesabın işi değil o sayfa. Yöneticiye
 *     "Bahçem'e erişimin yok" kartı göstermek gürültü; doğrusu onu Yönetim'e almak.
 */
export function RolGecidi({ izin, saglayici, yonlendir }: {
  izin: Rol[]
  saglayici?: 'sinif'
  /** Yetkisiz rolü uyarı kartı yerine kendi ana ekranına indir (öğrenci yüzeyi kapıları). */
  yonlendir?: boolean
}) {
  const { profile, profilYukleniyor } = useAuth()

  if (profilYukleniyor) return <PanoIskeleti sutun={2} />

  const rol = rolBul(profile)
  if (!izin.includes(rol)) {
    return yonlendir ? <Navigate to={ROL_ANA_YOL[rol]} replace /> : <YetkiYok rol={rol} />
  }

  const govde = <Outlet />
  if (saglayici !== 'sinif') return govde

  /**
   * VEKİL KAPSAM (0025) — yönetici sınıf yüzeyine ancak bir öğretmen SEÇEREK girer.
   *
   * ⚠️ Kapsamsız yönetici burada durdurulur, ekran açılmaz. Sunucu zaten 403
   * `ogretmen_secilmedi` döner ama istemcide de kesmek şart: aksi hâlde yönetici
   * beş panel dolusu hata toast'u görür ve "uygulama bozuk" sanır. Sebebi ve
   * çözümü tek ekranda söylenir.
   */
  const vekil = rol === 'admin'
  if (vekil && !kapsamOku()) return <KapsamSecilmedi />

  return (
    <SinifSaglayici>
      {vekil && <VekilSerit />}
      {govde}
    </SinifSaglayici>
  )
}

/** Yönetici sınıf yüzeyine kapsamsız geldi — yol gösterir, boş ekran göstermez. */
function KapsamSecilmedi() {
  const nav = useNavigate()
  return (
    <div className="ekran-ust">
      <Durum
        baslik="Önce bir sınıf seç."
        soz="Sınıf ekranlarına bir öğretmenin gözüyle girilir. Burada yaptığın değişiklikler o öğretmenin adına kaydedilir."
        eylem="Sınıflara git"
        yap={() => { void nav('/kule/siniflar') }}
      />
    </div>
  )
}
