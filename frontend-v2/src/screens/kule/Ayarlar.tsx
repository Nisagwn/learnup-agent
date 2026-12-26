import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { apiGet, apiPost, apiPut } from '../../lib/api'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { useAsync } from '../../lib/useAsync'
import { useAgentTaskStatus } from '../../lib/useAgentTaskStatus'
import type {
  AdminOzgunlukYaniti, EsikDegisYanit, EvalTetikYanit, OnbellekDusYanit,
} from '../../lib/types.admin'
import { Sayfa } from '../../components/RolGecidi'
import { Gelmedi, Masa, Onay, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'

/**
 * AYARLAR: yöneticinin kendi hesabı ve sistem ayarları. Özgünlük ekranı sınırı açıklar, burası değiştirir.
 */
export function Ayarlar() {
  return (
    <Sayfa>
      <PanoBas baslik="Ayarlar" soz="Hesabın ve sistemin ayarları. Sistem değişiklikleri denetim defterine yazılır." resim="solved_25" />
      <Masa>
        <div className="pn-iki esit">
          <div><HesapPaneli /><SifrePaneli /></div>
          <div><EsikPaneli /><OpsPaneli /></div>
        </div>
      </Masa>
    </Sayfa>
  )
}

/* ── Kendi künyesi ───────────────────────────────────────────────────────── */

function HesapPaneli() {
  const { profile, user, refreshProfile } = useAuth()
  const [ad, setAd] = useState('')
  const [mesgul, setMesgul] = useState(false)

  useEffect(() => { setAd(profile?.name ?? '') }, [profile?.name])

  const kaydet = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const yeni = ad.trim()
    if (!yeni) { toast.error('Ad boş olamaz'); return }
    if (yeni === (profile?.name ?? '')) { toast.info('Değişiklik yok'); return }
    setMesgul(true)
    try {
      // ⚠️ KENDİ SATIRI → doğrudan Supabase. `name` 0019 beyaz listesinde (istemci
      // yazabilir); rol/onay gibi YETKİ alanları o listede DEĞİL ve buradan yazılamaz.
      // Yönetim ucu (/admin/kullanici/:id) BAŞKASININ künyesi içindir.
      const { error } = await supabase.from('profiles').update({ name: yeni }).eq('id', user!.id)
      if (error) throw new Error(error.message)
      await refreshProfile()
      toast.success('Adın güncellendi')
    } catch (err: any) {
      toast.error(err?.message ?? 'Ad güncellenemedi')
    } finally {
      setMesgul(false)
    }
  }

  return (
    <form className="pn-kart" onSubmit={kaydet}>
      <h2>Hesabım</h2>
      <p className="pn-alt">Panelde ve denetim defterinde görünen adın.</p>

      <label className="pn-alan">
        <span>Ad</span>
        <input value={ad} onChange={(e) => setAd(e.target.value)} maxLength={80} placeholder="Adın" />
      </label>
      <label className="pn-alan">
        <span>E-posta</span>
        <input value={user?.email ?? ''} disabled />
      </label>
      <p className="pn-alt mt-1">E-posta buradan değiştirilemiyor.</p>

      <button type="submit" className="dugme az mt-4" disabled={mesgul}>
        {mesgul ? 'Kaydediliyor' : 'Kaydet'}
      </button>
    </form>
  )
}

/* ── Şifre ───────────────────────────────────────────────────────────────── */

function SifrePaneli() {
  const [sifre, setSifre] = useState('')
  const [tekrar, setTekrar] = useState('')
  const [mesgul, setMesgul] = useState(false)

  const degistir = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (sifre.length < 8) { toast.error('Şifre en az 8 karakter olmalı'); return }
    if (sifre !== tekrar) { toast.error('Şifreler eşleşmiyor'); return }
    setMesgul(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: sifre })
      if (error) throw new Error(error.message)
      setSifre(''); setTekrar('')
      toast.success('Şifren değiştirildi')
    } catch (err: any) {
      toast.error(err?.message ?? 'Şifre değiştirilemedi')
    } finally {
      setMesgul(false)
    }
  }

  return (
    <form className="pn-kart" onSubmit={degistir}>
      <h2>Şifre</h2>
      <p className="pn-alt">
        En az 8 karakter. Başkasının şifresi için Kullanıcılar ekranını kullan.
      </p>

      <label className="pn-alan">
        <span>Yeni şifre</span>
        <input type="password" value={sifre} onChange={(e) => setSifre(e.target.value)} autoComplete="new-password" />
      </label>
      <label className="pn-alan">
        <span>Yeni şifre (tekrar)</span>
        <input type="password" value={tekrar} onChange={(e) => setTekrar(e.target.value)} autoComplete="new-password" />
      </label>

      <button type="submit" className="pn-btn mt-4" disabled={mesgul || !sifre || !tekrar}>
        {mesgul ? 'Değiştiriliyor' : 'Şifreyi değiştir'}
      </button>
    </form>
  )
}

/* ── Özgünlük eşikleri ───────────────────────────────────────────────────── */

function EsikPaneli() {
  const oz = useAsync<AdminOzgunlukYaniti>(() => apiGet('/admin/ozgunluk').then(sart('esikler')), [])
  const [taslak, setTaslak] = useState<Record<string, string>>({})
  const [mesgul, setMesgul] = useState<string | null>(null)

  const [sorulan, setSorulan] = useState<{ subject: string; mevcut: number; yeni: number } | null>(null)

  const kaydet = async (subject: string, mevcut: number, onayli = false): Promise<void> => {
    const yeni = Number(taslak[subject])
    if (!Number.isFinite(yeni) || yeni <= 0 || yeni >= 1) {
      toast.error('Sınır 0 ile 1 arasında olmalı, örneğin 0,62')
      return
    }
    // Sınırı YÜKSELTMEK birbirine daha çok benzeyen soruları havuza alır ve geri alınsa da o sorular kalır: onay ister.
    if (yeni > mevcut && !onayli) { setSorulan({ subject, mevcut, yeni }); return }
    setMesgul(subject)
    try {
      const y: EsikDegisYanit = await apiPut('/admin/ozgunluk/esik', { subject, esik: yeni })
      toast.success(`${subject} için yeni sınır ${y.yeni}`)
      if (!y.denetimYazildi) {
        toast.warning('Sınır değişti ama denetim defterine yazılamadı.', { duration: 9000 })
      }
      setTaslak((t) => { const k = { ...t }; delete k[subject]; return k })
      oz.reload()
    } catch (err: any) {
      toast.error(err?.message ?? 'Sınır güncellenemedi', { duration: 7000 })
    } finally {
      setMesgul(null)
    }
  }

  const d = oz.data
  return (
    <section className="pn-kart">
      <h2>Benzerlik sınırları</h2>
      <p className="pn-alt">Yeni soru, aynı dersteki bir soruya bu sınırdan fazla benziyorsa elenir. Sınırı yükseltmek kapıyı gevşetir, düşürmek sıkılaştırır.</p>
      {oz.loading && !d ? <div className="pn-iskelet mt-4 h-40" />
        : oz.error || !d ? <div className="mt-4"><Gelmedi ne="Sınırlar" hata={oz.error} yenile={oz.reload} /></div>
          : (
            <>
              {d.kaynakDB === false && <p className="pn-uyari mt-3">Sınırlar şu an varsayılan değerlerden okunuyor. Kaydettiğin değer henüz yürürlüğe girmez.</p>}
              {d.esikler.length === 0 && <p className="pn-alt mt-3">Henüz sınırı olan ders yok.</p>}
              <ul className="mt-3">
                {d.esikler.map((e) => {
                  const taslakDeger = taslak[e.subject]
                  const degisti = taslakDeger !== undefined && Number(taslakDeger) !== e.esik
                  return (
                    <li key={e.subject} className="ay-esik">
                      <div><b>{e.subject}</b><span className="pn-alt">{[e.havuzAdedi != null && `${e.havuzAdedi} soru`, e.taban && 'ortak sınır'].filter(Boolean).join(', ')}</span></div>
                      <input
                        type="number" step="0.01" min="0.01" max="0.99" inputMode="decimal"
                        value={taslakDeger ?? String(e.esik ?? '')}
                        onChange={(ev) => setTaslak((t) => ({ ...t, [e.subject]: ev.target.value }))}
                        aria-label={`${e.subject} benzerlik sınırı`}
                      />
                      <button type="button" className="pn-btn" disabled={!degisti || mesgul === e.subject} aria-label={`${e.subject} sınırını kaydet`} onClick={() => { void kaydet(e.subject, e.esik) }}>
                        {mesgul === e.subject ? 'Bekle' : 'Kaydet'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
      <Onay acik={!!sorulan} kapat={() => setSorulan(null)} baslik="Sınır gevşesin mi?" eylem="Evet, yükselt" yap={async () => { if (sorulan) await kaydet(sorulan.subject, sorulan.mevcut, true) }}>
        {sorulan && `${sorulan.subject} sınırı ${sorulan.mevcut} yerine ${sorulan.yeni} olacak. Birbirine daha çok benzeyen sorular havuza girer; sonradan geri alsan da o sorular kalır.`}
      </Onay>
    </section>
  )
}

/* ── Ops ─────────────────────────────────────────────────────────────────── */

/** Yoklama durumunu yöneticinin okuyacağı cümleye çevirir. */
const GOREV_METNI: Record<string, string> = {
  PENDING: 'Sırada bekliyor.',
  RUNNING: 'Ölçülüyor, birkaç dakika sürebilir.',
  COMPLETED: 'Ölçüm tamamlandı. Sonuç Yönetim ekranında.',
  FAILED: 'Ölçüm başarısız oldu.',
  // ⚠️ "Başarısız" DEĞİL: görev arka planda sürüyor olabilir, yalnız bu ekran beklemeyi bıraktı.
  zaman_asimi: 'Uzun sürdü, burada beklemeyi bıraktık. Sonucu Yönetim ekranında görürsün.',
}

function OpsPaneli() {
  const [mesgul, setMesgul] = useState<'onbellek' | 'eval' | null>(null)
  const [sonuc, setSonuc] = useState<string | null>(null)

  /**
   * Eval görevinin CANLI takibi.
   *
   * Eskiden `202 Accepted` ile dönen taskId yalnız metin olarak basılıyordu ("…kuyruğa alındı:
   * 3f2a1b9c…") ve orada bitiyordu: yönetici görevin koşup koşmadığını, bittiğini ya da
   * patladığını hiçbir yerden göremiyordu. Sunucuda GET /agents/status/:taskId ZATEN vardı,
   * yalnız hiç çağrılmıyordu.
   */
  const [evalTaskId, setEvalTaskId] = useState<string | null>(null)
  const evalGorev = useAgentTaskStatus(evalTaskId)

  const onbellekDus = async (): Promise<void> => {
    setMesgul('onbellek')
    try {
      const y: OnbellekDusYanit = await apiPost('/admin/onbellek/dus', {})
      // Sonuç SAYIYLA gösterilir: basıldıktan sonra bir şey olup olmadığı
      // bilinemeyen bir ops düğmesi, olmayan bir düğmeden farksızdır.
      setSonuc([y.panel, y.kimlik, y.sinif, y.redis].every((n) => typeof n === 'number') ? `${y.panel + y.kimlik + y.sinif + y.redis} eski kayıt silindi, sayılar yeniden hesaplanacak.` : 'Sayılar yeniden hesaplanacak.')
      toast.success('Sayılar yenilendi')
    } catch (err: any) {
      toast.error(err?.message ?? 'Sayılar yenilenemedi')
    } finally {
      setMesgul(null)
    }
  }

  const evalKostur = async (): Promise<void> => {
    setMesgul('eval')
    try {
      const y: EvalTetikYanit = await apiPost('/admin/eval/kosum', {})
      setSonuc(null)
      setEvalTaskId(y.taskId) // → useAgentTaskStatus yoklamayı başlatır
      toast.success('Kalite ölçümü sıraya alındı, durumu aşağıda izleyebilirsin', { duration: 7000 })
    } catch (err: any) {
      toast.error(err?.message ?? 'Ölçüm başlatılamadı', { duration: 7000 })
    } finally {
      setMesgul(null)
    }
  }

  return (
    <section className="pn-kart">
      <h2>Sistem</h2>
      <p className="pn-alt">
        Sayılar eski görünüyorsa yenile. Kalite ölçümü arka planda yapılır, birkaç dakika sürer.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="pn-btn"
          disabled={mesgul !== null}
          onClick={onbellekDus}
        >
          {mesgul === 'onbellek' ? 'Yenileniyor' : 'Sayıları yenile'}
        </button>
        <button
          type="button"
          className="pn-btn"
          disabled={mesgul !== null}
          onClick={evalKostur}
        >
          {mesgul === 'eval' ? 'Başlatılıyor' : 'Kaliteyi yeniden ölç'}
        </button>
      </div>

      {sonuc && <p className="pn-alt mt-3">{sonuc}</p>}

      {/* Eval görevinin canlı durumu — yoklama başlamadıysa ('bos') hiçbir şey çizilmez. */}
      {evalGorev.durum !== 'bos' && (
        <p className="pn-alt mt-3" role="status" aria-live="polite">
          {GOREV_METNI[evalGorev.durum] ?? evalGorev.durum}
          {evalGorev.hata && `, ${evalGorev.hata}`}
        </p>
      )}
    </section>
  )
}
