import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { apiGet, apiPost } from '../lib/api.js'
import { useAsync } from '../lib/useAsync'
import { Icon } from '../ui'
import type { CihazCikisYaniti, CihazSatiri, OturumListesiYaniti } from '../lib/types'
import type { AdminOturumlarYaniti } from '../lib/types.admin'

/**
 * OTURUM (CİHAZ) YÖNETİMİ — kullanıcının kendi cihazları + yöneticinin görünümü.
 *
 * ⚠️ BU EKRANIN VAR OLUŞ SEBEBİ: backend'de oturum defteri var (learnup-brain/src/lib/
 * oturum.ts) ve "çıkış yap" artık sunucuda gerçekten bir şey yapıyor — ama kullanıcının
 * "nerelerde açığım?" sorusunu soracağı bir yüzey yoktu. Çalınan token'ın farkına
 * varmanın tek yolu bu liste.
 *
 * ⚠️ `katmanAcik:false` BOŞ LİSTE DEĞİLDİR ve ayrı çizilir. Defter kapalıyken boş listeyi
 * "hiçbir yerde açık değilsin" diye göstermek, kullanıcıya olmayan bir güvenlik hissi
 * satmak olurdu — bu dosyadaki tek kırmızı çizgi budur.
 *
 * STİL: kullanıcının kendi listesi Profil'in stiliyle çizilir (profil.css · pf-cihaz);
 * buradaki ot-* sınıfları yönetici görünümünün ve iki ekranın ortak penceresinindir.
 */

const stil = `
  .ot-liste { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  .ot-satir { display: flex; align-items: center; gap: 11px; padding: 11px 12px; border-radius: 13px; background: var(--ic); }
  .ot-ikon { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; flex: 0 0 auto;
    background: color-mix(in srgb, var(--bilgi) 14%, transparent); }
  .ot-ikon svg { width: 16px; height: 16px; }
  .ot-govde { min-width: 0; flex: 1; }
  .ot-govde b { display: block; font-size: 15px; font-weight: 600; color: var(--metin1);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ot-govde span { display: block; font-size: 13px; color: var(--metin3); margin-top: 2px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ot-overlay { position: fixed; inset: 0; z-index: 85; background: rgba(8, 22, 16, .6); }
  .ot-modal { position: fixed; left: 50%; top: 50%; z-index: 86; transform: translate(-50%,-50%);
    width: min(430px, calc(100vw - 32px)); padding: 30px; font: 400 17px/1.5 Inter, sans-serif; }
  .ot-modal p { margin: 10px 0 24px; color: #3f5a4c; }
  .ot-modal > div { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 26px; }
  .ot-modal .yazi-dugme:hover:not(:disabled) { color: #1e6b4c; }
`

/** "az önce", "12 dk önce", "3 sa önce", "2 gün önce", "14.03.2026" */
function gecenSure(iso: string | null): string {
  if (!iso) return 'son girişi bilinmiyor'
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return 'son girişi bilinmiyor'
  const dk = Math.floor((Date.now() - t) / 60_000)
  if (dk < 1) return 'az önce'
  if (dk < 60) return `${dk} dk önce`
  const sa = Math.floor(dk / 60)
  if (sa < 24) return `${sa} sa önce`
  const gun = Math.floor(sa / 24)
  if (gun < 7) return `${gun} gün önce`
  return new Date(t).toLocaleDateString('tr-TR')
}

/**
 * Cihaz adı — etiket yoksa UA'nın ilk parçası, o da yoksa "Bilinmeyen cihaz".
 *
 * ⚠️ UYDURMA YOK: backend tanıyamadığı UA için null döner (oturum.ts `cihazEtiketi`).
 * Burada "Chrome" diye tahmin etmek, kullanıcının kendi cihazını yanlış tanımasına ve
 * yanlış oturumu kapatmasına yol açardı.
 */
function cihazAdi(o: { cihaz: string | null; userAgent?: string | null }): string {
  if (o.cihaz) return o.cihaz
  const ua = o.userAgent?.trim()
  if (ua) return ua.length > 42 ? `${ua.slice(0, 42)}…` : ua
  return 'Bilinmeyen cihaz'
}

/**
 * IP gösterimi — ÖZEL AĞ ADRESLERİ HAM GÖSTERİLMEZ; "yerel ağ" yazılır.
 *
 * ⚠️ NEDEN: ters vekil arkasında istemcinin gerçek adresi yerel olabilir. Docker'da
 * tarayıcı host makinede açıldığında nginx istemciyi bridge gateway'i (172.18.0.1)
 * olarak görür; bu YANLIŞ bir okuma değil, ağın gerçeği. Ama kullanıcıya `172.18.0.1`
 * göstermek hiçbir şey anlatmıyor, üstelik "bu ben miyim?" sorusunu doğuruyor —
 * oysa listenin tek işi tanıma/tanımama kararını kolaylaştırmak.
 *
 * Genel (public) IP'ler AYNEN gösterilir: asıl ayırt edici bilgi odur, gizlenmez.
 */
function ipEki(ip: string | null | undefined): string {
  const ham = ip?.trim()
  if (!ham) return ''
  // Express IPv4'ü IPv6'ya eşlenmiş biçimde verebilir: "::ffff:172.18.0.1"
  const a = ham.toLowerCase().replace(/^::ffff:/, '')
  const yerel = ', yerel ağ'

  if (a === '::1') return yerel                                  // IPv6 loopback
  if (a.startsWith('fe80:')) return yerel                        // IPv6 link-local
  if (/^f[cd]/.test(a)) return yerel                             // IPv6 benzersiz-yerel (ULA)

  const p = a.split('.')
  if (p.length === 4 && p.every((o) => /^\d{1,3}$/.test(o))) {
    const o1 = Number(p[0])
    const o2 = Number(p[1])
    if (o1 === 10 || o1 === 127) return yerel                    // 10/8, loopback
    if (o1 === 192 && o2 === 168) return yerel                   // 192.168/16
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return yerel         // 172.16/12 — Docker buraya düşer
    if (o1 === 169 && o2 === 254) return yerel                   // link-local
  }
  return `, ${ham}`
}

/* ═══════════════════════════════════════════════════════════════════════════
   KULLANICI GÖRÜNÜMÜ — Profilim > Ayarlar içinde
   ═══════════════════════════════════════════════════════════════════════════ */

/** Seyrek iş: kapalı durur, liste ancak açılınca istenir. */
export function OturumlarKarti({ onHepsindenCik }: { onHepsindenCik: () => Promise<void> }) {
  const [acik, setAcik] = useState(false)
  return (
    <details className="pf-cihaz" onToggle={(e) => setAcik(e.currentTarget.open)}>
      <summary><h2 className="b3">Açık olduğun cihazlar</h2></summary>
      {acik && <CihazListesi onHepsindenCik={onHepsindenCik} />}
    </details>
  )
}

function CihazListesi({ onHepsindenCik }: { onHepsindenCik: () => Promise<void> }) {
  const liste = useAsync<OturumListesiYaniti>(() => apiGet('/oturum/liste'), [])
  const [mesgul, setMesgul] = useState<string | null>(null)

  /**
   * ⚠️ SATIRIN TÜM OTURUMLARI KAPATILIR, yalnız en yenisi değil. Satır artık bir cihazı
   * temsil ediyor ve o cihazın her girişi ayrı bir oturum: tek sid kapatmak, satırı listeden
   * düşürüp geri kalanları sessizce açık bırakırdı — yani kullanıcı kapattığını sanırdı.
   */
  const cikar = async (satirKey: string, sidler: string[], etiket: string): Promise<void> => {
    setMesgul(satirKey)
    try {
      const y: CihazCikisYaniti = await apiPost('/oturum/cihaz-cikis', { sidler })
      toast.success(`${etiket}: ${y.kapatilan} giriş kapatıldı`)
      liste.reload()
    } catch (e: any) {
      toast.error(e?.message ?? 'Cihaz çıkarılamadı')
    } finally {
      setMesgul(null)
    }
  }

  const oturumlar = liste.data?.oturumlar ?? []
  const katmanAcik = liste.data?.katmanAcik ?? true

  return (
    <>
      <style>{stil}</style>
      {liste.loading && !liste.data && <p role="status">Cihazların yükleniyor…</p>}
      {liste.error && (
        <div role="alert">
          <p>Cihazların şu an gelmedi.</p>
          <button type="button" className="yazi-dugme" onClick={() => liste.reload()}>Yeniden dene</button>
        </div>
      )}
      {liste.data && !katmanAcik && <p>Açık cihazların şu an listelenemiyor. Bu, hiçbir yerde açık olmadığın anlamına gelmez.</p>}
      {liste.data && katmanAcik && (
        <>
          <p>{oturumlar.length ? 'Tanımadığın bir cihaz görürsen çıkar ve şifreni değiştir.' : 'Kayıtlı açık cihaz yok.'}</p>
          <ul>
            {oturumlar.map((o) => {
              // Kullanılan oturum HARİÇ, bu cihazdaki eski girişler: kullanıcı kendi ekranından atılmadan temizlik yapabilsin.
              const eskiler = o.sidler.filter((s) => s !== o.buSid)
              const bekliyor = mesgul === o.sid
              return (
                <li key={o.sid}>
                  <div>
                    <strong>{cihazAdi(o)}{o.buCihaz && ', bu cihaz'}</strong>
                    {gecenSure(o.sonGorulme)}{ipEki(o.ip)}{o.oturumSayisi > 1 && `, ${o.oturumSayisi} giriş`}
                  </div>
                  {o.buCihaz
                    ? eskiler.length > 0 && <button type="button" className="yazi-dugme" disabled={bekliyor} onClick={() => cikar(o.sid, eskiler, 'Eski girişler')}>{bekliyor ? 'Kapatılıyor…' : 'Eski girişleri kapat'}</button>
                    : <button type="button" className="yazi-dugme" aria-label={`${cihazAdi(o)} cihazını çıkar`} disabled={bekliyor} onClick={() => cikar(o.sid, o.sidler, cihazAdi(o))}>{bekliyor ? 'Çıkarılıyor…' : 'Çıkar'}</button>}
                </li>
              )
            })}
          </ul>
          <HepsindenCikDialog adet={oturumlar.length} onOnay={onHepsindenCik} />
        </>
      )}
    </>
  )
}

/**
 * "Tüm cihazlardan çık" onayı.
 *
 * ⚠️ ONAY ŞART: eylem kendi oturumunu da kapatır, yani kullanıcı bir sonraki saniyede
 * giriş ekranına düşer. Tek tıkla olması, yanlışlıkla tıklayanı sınav ortasında dışarı
 * atmak demekti.
 */
function HepsindenCikDialog({ adet, onOnay }: { adet: number; onOnay: () => Promise<void> }) {
  const [mesgul, setMesgul] = useState(false)
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="yazi-dugme">Tüm cihazlardan çık</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ot-overlay" />
        <Dialog.Content className="kagit ot-modal">
          <Dialog.Title asChild><h2 className="b2">Her yerden çıkıyorsun</h2></Dialog.Title>
          <Dialog.Description asChild>
            <p>
              {adet > 1 ? `${adet} cihazın hepsinden çıkarsın` : 'Çıkış yaparsın'}, <b>şu an kullandığın cihaz dahil</b>.
              Devam etmek için yeniden giriş yaparsın. Hesabındaki hiçbir şey silinmez.
            </p>
          </Dialog.Description>
          <div>
            <Dialog.Close asChild><button type="button" className="dugme az">Vazgeç</button></Dialog.Close>
            <button
              type="button" className="yazi-dugme"
              disabled={mesgul}
              onClick={async () => {
                setMesgul(true)
                try {
                  await onOnay()
                } catch (e: any) {
                  toast.error(e?.message ?? 'Oturumlar kapatılamadı')
                  setMesgul(false)
                }
              }}
            >
              {mesgul ? 'Kapatılıyor…' : 'Her yerden çık'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   YÖNETİCİ GÖRÜNÜMÜ — Kullanıcılar > seçili hesabın detayı
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Bir hesabın açık cihazları (salt-okunur liste).
 *
 * ⚠️ `nonce` ile dışarıdan tazelenir: oturum kapatma eylemi ekranın kendi
 * handler'ında (toast + denetim uyarısı orada), bu bölüm yalnız sonucu gösterir.
 */
export function AdminOturumBolumu({ userId, nonce }: { userId: string; nonce: number }) {
  const veri = useAsync<AdminOturumlarYaniti>(() => apiGet(`/admin/kullanici/${userId}/oturumlar`), [userId, nonce])
  const oturumlar = veri.data?.oturumlar ?? []

  return (
    <div className="ku-bolum">
      <style>{stil}</style>
      <div className="etiket">Açık cihazlar</div>
      {veri.loading && !veri.data && <p className="silik">Yükleniyor…</p>}
      {veri.error && <p className="silik">Cihaz listesi alınamadı: {veri.error}</p>}
      {!veri.loading && !veri.error && !veri.data?.katmanAcik && (
        <p className="silik">
          Oturum kaydı kapalı, bu hesabın nerelerde açık olduğu ölçülemiyor.
        </p>
      )}
      {!veri.error && veri.data?.katmanAcik && oturumlar.length === 0 && (
        <p className="silik">Kayıtlı açık oturum yok.</p>
      )}
      {!veri.error && veri.data?.katmanAcik && oturumlar.length > 0 && (
        <div className="ot-liste">
          {oturumlar.map((o) => (
            <div key={o.sid} className="ot-satir">
              <span className="ot-ikon"><Icon name="shield" size={16} color="var(--bilgi)" /></span>
              <div className="ot-govde">
                <b>{cihazAdi(o)}</b>
                <span>
                  {gecenSure(o.sonGorulme)}{ipEki(o.ip)}
                  {o.oturumSayisi > 1 && `, ${o.oturumSayisi} giriş`}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * "Tüm oturumları kapat" — askının hafif hâli.
 *
 * ⚠️ ASKI DEĞİLDİR ve diyalog bunu açıkça söyler: hesap açık kalır, kullanıcı yeniden
 * giriş yapıp devam edebilir. Çalıntı token şüphesinde doğru araç budur; kalıcı durdurma
 * askı düğmesidir. İkisini aynı cümlede ayırmazsak yönetici yanlışını sonradan öğrenir.
 */
export function OturumKapatDialog({ ad, onKapat }: {
  ad: string | null
  onKapat: () => Promise<void>
}) {
  const [mesgul, setMesgul] = useState(false)
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="ku-btn">Oturumları kapat</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ot-overlay" />
        <Dialog.Content className="kagit ot-modal">
          <style>{stil}</style>
          <Dialog.Title asChild><h2 className="b2">Tüm oturumlar kapatılsın mı?</h2></Dialog.Title>
          <Dialog.Description asChild>
            <p>
              <b>{ad ?? 'Bu kullanıcı'}</b> tüm cihazlarından çıkarılır ve yeniden giriş yapması gerekir.
              Hesap <b>askıya alınmaz</b>, verisi, sınıf bağı ve ilerlemesi olduğu gibi kalır,
              kullanıcı hemen tekrar girebilir. İşlem denetim defterine yazılır.
            </p>
          </Dialog.Description>
          <div>
            <Dialog.Close asChild><button type="button" className="dugme az">Vazgeç</button></Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button" className="yazi-dugme"
                disabled={mesgul}
                onClick={async () => {
                  setMesgul(true)
                  try { await onKapat() } finally { setMesgul(false) }
                }}
              >
                {mesgul ? 'Kapatılıyor…' : 'Evet, kapat'}
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
