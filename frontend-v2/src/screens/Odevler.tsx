import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { CizimAlani, KalemKutusu, useKalemlik } from '../components/Kalemlik'
import { cn } from '../lib/cn'
import { useAuth } from '../lib/auth'
import { useAsync, useVeri } from '../lib/useAsync'
import { ODEVLER } from '../lib/veriler'
import { apiGet, apiPost } from '../lib/api.js'
import { tarihKisa } from '../lib/format'
import { odevCevapOku, odevCevapYaz } from '../lib/odevCevap'
import { NAV_H } from '../lib/layout'
import type { OdevListesi, OdevOzeti, HedefliSetOzeti, OdevSorusu } from '../lib/types'
import { Siklar, SoruMetni, Yol } from './Coz'
import './odevler.css'

/* ═══════════════════════════════════════════════════════════════════════════
   ÖDEVLER — ipe mandallanmış kâğıtlar. En acil çözülebilir ödev başta ve büyük;
   gönderilenler altta. Yalnız öğretmeni olan öğrencide görünür.
   · Veri: tek istek GET /assignments (assignments + targeted)
   · Sorular CEVAPSIZ gelir, cevaplar yerelde saklanır (lib/odevCevap.ts), TEK gönderim (onaylı) → puan sunucudan
   · Tarihi olmayan ödevde kalan gün yazılmaz (null ≠ 0); sorusu kalmamış ödev görünür ama çözülmez
   · Çözerken soru ekranının sade dili kullanılır (Coz.tsx parçaları, coz.css)
   ═══════════════════════════════════════════════════════════════════════════ */

const HARFLER = ['A', 'B', 'C', 'D', 'E']

type Aktif =
  | { tur: 'sinif'; odev: OdevOzeti; inceleme?: boolean }
  | { tur: 'hedefli'; odev: HedefliSetOzeti; inceleme?: boolean }

/** Açık ödevin adresteki adı (`?odev=sinif-…`) ve cevap kaydının anahtarı. */
const odevAdi = (a: Aktif) => `${a.tur}-${a.odev.id}`

/* ── Saf tarih yardımcıları — sayı uydurulmaz, sunucu değerinden hesap ─────── */

/** Takvim günü farkı (bugün→son tarih). Tarih yok/bozuksa null (null ≠ 0). */
function kalanGun(dueDate: string | null): number | null {
  if (!dueDate) return null
  const d = new Date(dueDate)
  if (Number.isNaN(d.getTime())) return null
  const gun = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  return Math.round((gun(d) - gun(new Date())) / 86_400_000)
}

/** "23 Temmuz 23:59" — saat gece yarısıysa yalnız tarih. */
function sonTarihMetni(iso: string): string | null {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const saatVar = d.getHours() !== 0 || d.getMinutes() !== 0
  const saat = saatVar ? ` ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''
  return `${tarihKisa(d)}${saat}`
}

const kalanYaz = (g: number) => (g < 0 ? 'Süresi geçti' : g === 0 ? 'Son gün bugün' : g === 1 ? 'Son gün yarın' : `${g} gün kaldı`)

export function Odevler() {
  const git = useNavigate()
  const liste = useVeri<OdevListesi>(ODEVLER)
  const { profile, user } = useAuth()
  // Açık ödev adreste durur: geri tuşu listeye döner, yenileme aynı ödevi açar.
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const acik = params.get('odev')
  const gonderildi = useRef(false)

  // Öğretmen adı profil satırından (teacher_name cache'i); yoksa GÖSTERİLMEZ — uydurma yok.
  const ogretmenAdi: string | null =
    typeof profile?.teacher_name === 'string' && profile.teacher_name.trim() ? profile.teacher_name.trim() : null

  const v = liste.data

  // Bekleyen sınıf ödevleri — son tarihe göre acilden uzağa (tarihi olmayan sona).
  const bekleyen = useMemo(() => {
    const arr = (v?.assignments ?? []).filter((a) => a.submission == null)
    const k = (a: OdevOzeti) => kalanGun(a.dueDate) ?? Number.MAX_SAFE_INTEGER
    return [...arr].sort((a, b) => k(a) - k(b))
  }, [v])

  const bekleyenHedefli = useMemo(
    () => (v?.targeted ?? []).filter((t) => t.status !== 'completed'),
    [v],
  )

  // Geçmiş: gönderilen sınıf ödevleri + tamamlanan hedefli setler (yeniden eskiye).
  const gecmis = useMemo(() => {
    if (!v) return []
    const sinif = v.assignments
      .filter((a) => a.submission != null)
      .map((a) => ({
        anahtar: `s-${a.id}`,
        ad: a.title,
        skor: a.submission!.score != null && a.submission!.maxScore
          ? { puan: a.submission!.score, max: a.submission!.maxScore } : null,
        tarih: a.submission!.submittedAt,
        hedef: { tur: 'sinif', odev: a, inceleme: true } as Aktif,
      }))
    const hedefli = v.targeted
      .filter((t) => t.status === 'completed')
      .map((t) => ({
        anahtar: `h-${t.id}`,
        ad: t.title,
        skor: t.score != null && t.maxScore ? { puan: t.score, max: t.maxScore } : null,
        tarih: t.completedAt,
        hedef: { tur: 'hedefli', odev: t, inceleme: true } as Aktif,
      }))
    return [...sinif, ...hedefli].sort(
      (x, y) => (y.tarih ? Date.parse(y.tarih) : 0) - (x.tarih ? Date.parse(x.tarih) : 0),
    )
  }, [v])

  const ac = (a: Aktif) => setParams({ odev: odevAdi(a) }, { state: { listeden: true } })
  const kapat = () => (state?.listeden ? git(-1) : setParams({}, { replace: true }))
  const { reload } = liste
  useEffect(() => {
    if (!acik && gonderildi.current) { gonderildi.current = false; reload() }
  }, [acik, reload])

  const aktif = useMemo<Aktif | null>(() => {
    const hepsi: Aktif[] = [
      ...(v?.assignments ?? []).map((a) => ({ tur: 'sinif' as const, odev: a, inceleme: a.submission != null })),
      ...(v?.targeted ?? []).map((t) => ({ tur: 'hedefli' as const, odev: t, inceleme: t.status === 'completed' })),
    ]
    return hepsi.find((a) => odevAdi(a) === acik) ?? null
  }, [v, acik])

  if (aktif) {
    return (
      <OdevCoz
        key={odevAdi(aktif)}
        aktif={aktif}
        kisi={user?.id ?? ''}
        onGonderildi={() => { gonderildi.current = true }}
        onKapat={kapat}
      />
    )
  }

  // Kâğıt sırası: çözülebilen en acil sınıf ödevi, sonra öbürleri, sonra sana özel setler; sorusu olmayan sona.
  const kagitlar = [
    ...bekleyen.map((a) => ({ id: a.id, ad: a.title, soru: a.soruSayisi, kalan: kalanGun(a.dueDate), son: a.dueDate ? sonTarihMetni(a.dueDate) : null, ozel: false, ac: { tur: 'sinif', odev: a } as Aktif })),
    ...bekleyenHedefli.map((t) => ({ id: t.id, ad: t.title, soru: t.soruSayisi, kalan: null, son: null, ozel: true, ac: { tur: 'hedefli', odev: t } as Aktif })),
  ].sort((a, b) => +(a.soru === 0) - +(b.soru === 0))

  return (
    <div className="od" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      {liste.loading && !v ? <p role="status">Ödevlerin yükleniyor…</p>
        : liste.error ? (
          <Soz baslik="Ödevlerin gelmedi." metin="Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.">
            <button type="button" className="od-dugme" onClick={() => liste.reload()}>Yeniden dene</button>
          </Soz>
        ) : (
          <>
            {kagitlar.length
              ? <Soz baslik={kagitlar.length === 1 ? 'Bir ödevin var.' : `${kagitlar.length} ödevin var.`} metin={`${ogretmenAdi ? `${ogretmenAdi} gönderdi. ` : ''}Her ödevi bir kez gönderebilirsin, puanı hemen görürsün.`} />
              : <Soz baslik={gecmis.length ? 'Bütün ödevlerin tamam.' : 'Henüz ödevin yok.'} metin="Öğretmenin yeni bir ödev gönderince burada asılı durur."><button type="button" className="od-dugme" onClick={() => git('/konular')}>Kendin bir konu seç</button></Soz>}
            {kagitlar.length > 0 && (
              <ul className="od-ip">
                {kagitlar.map((k, i) => (
                  <li key={k.id} className={cn(i === 0 && k.soru > 0 && 'one', !k.soru && 'bos')}>
                    <article>
                      {k.kalan != null ? <p className={cn('od-kalan', k.kalan <= 2 && 'acil')}>{kalanYaz(k.kalan)}</p> : k.ozel && <p className="od-kalan">Sana özel</p>}
                      <h2>{k.ad}</h2>
                      <p>{k.soru ? `${k.soru} soru` : 'Şu an sorusu yok, öğretmenin güncelleyecek.'}{k.son && `, son teslim ${k.son}`}</p>
                      {k.soru > 0 && <button type="button" className={i === 0 ? 'od-dugme' : 'od-yazi'} onClick={() => ac(k.ac)}>{i === 0 ? 'Çözmeye başla' : 'Çöz'}</button>}
                    </article>
                  </li>
                ))}
              </ul>
            )}
            {!kagitlar.length && <div className="od-bosip" aria-hidden />}
            {gecmis.length > 0 && (
              <section className="od-gecmis">
                <h2>Gönderdiklerin</h2>
                <ul>
                  {gecmis.map((g) => (
                    <li key={g.anahtar}>
                      <b>{g.skor ? `${g.skor.puan}/${g.skor.max}` : 'Puansız'}</b>
                      <span><strong>{g.ad}</strong>{g.tarih && !Number.isNaN(Date.parse(g.tarih)) && tarihKisa(new Date(g.tarih))}</span>
                      <button type="button" className="od-yazi" onClick={() => ac(g.hedef)}>Sorulara bak</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
    </div>
  )
}

const Soz = ({ baslik, metin, children }: { baslik: string; metin: string; children?: ReactNode }) => (
  <header><h1>{baslik}</h1><p>{metin}</p>{children}</header>
)

/* ═══ Çözüm: tek gönderim ve onay ════════════════════════════════════════════ */
function OdevCoz({ aktif, kisi, onGonderildi, onKapat }: { aktif: Aktif; kisi: string; onGonderildi: () => void; onKapat: () => void }) {
  const inceleme = aktif.inceleme === true
  const kalemlik = useKalemlik()
  const yol = aktif.tur === 'sinif'
    ? `/assignments/${aktif.odev.id}/questions`
    : `/assignments/targeted/${aktif.odev.id}/questions`
  const sorular = useAsync<{ title: string; questions: OdevSorusu[] }>(() => apiGet(yol), [yol])
  const [cevaplar, setCevaplar] = useState(() => (inceleme ? {} : odevCevapOku(kisi, odevAdi(aktif))))
  const sec = (soru: string, sik: number) => {
    const yeni = { ...cevaplar, [soru]: sik }
    setCevaplar(yeni)
    odevCevapYaz(kisi, odevAdi(aktif), yeni)
  }
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [sonuc, setSonuc] = useState<{ dogru: number; toplam: number } | null>(null)

  const qs = sorular.data?.questions ?? []
  const cevapli = qs.filter((q) => cevaplar[q.id] != null).length

  // İnceleme modunda skor liste verisinden (gerçek sonuç; yoksa gösterilmez).
  const skor = aktif.tur === 'sinif'
    ? (aktif.odev.submission && aktif.odev.submission.score != null && aktif.odev.submission.maxScore
        ? `${aktif.odev.submission.score}/${aktif.odev.submission.maxScore}` : null)
    : (aktif.odev.score != null && aktif.odev.maxScore ? `${aktif.odev.score}/${aktif.odev.maxScore}` : null)

  const gonder = async () => {
    if (gonderiliyor) return
    setGonderiliyor(true)
    try {
      // ⚠️ BOŞ SORULAR PAKETE KONMAZ.
      // Eskiden boşlar `selectedIndex: -1` ile gidiyordu; sunucu şeması ise
      // `selectedIndex: z.number().int().min(0)` — zod -1'i reddedip 400 döndürüyordu.
      // Yani arayüzün açıkça teşvik ettiği şey ("8/10 cevaplandı — boşlar yanlış sayılır",
      // onay modalı "2 soru boş") sunucuda kesin hatayla sonuçlanıyor, öğrenci ödevi
      // HİÇBİR ŞEKİLDE gönderemiyordu; tek çıkış her soruyu işaretlemekti.
      // Boşu hiç göndermemek doğru davranış: maxScore sunucuda ödevin KENDİ soru sayısından
      // hesaplanıyor (assignments.routes), dolayısıyla boşlar doğal olarak yanlış sayılır.
      const answers = qs
        .filter((q) => cevaplar[q.id] != null)
        .map((q) => ({ questionId: q.id, selectedIndex: cevaplar[q.id] }))
      const r = aktif.tur === 'sinif'
        ? await apiPost('/assignments/submit', { assignmentId: aktif.odev.id, answers })
        : await apiPost('/assignments/targeted/submit', { targetedAssignmentId: aktif.odev.id, answers })
      odevCevapYaz(kisi, odevAdi(aktif), null)
      onGonderildi()
      setSonuc({ dogru: Number(r?.correctCount ?? r?.autoScore ?? 0), toplam: Number(r?.maxScore ?? qs.length) })
    } catch (e: any) {
      toast.error('Gönderilemedi', { description: e?.message })
    } finally {
      setGonderiliyor(false)
    }
  }

  if (sonuc) return (
    <div className="cz od-tam"><div className="cz-orta">
      <h1>{sonuc.toplam} soruda {sonuc.dogru} doğru.</h1>
      <p>Ödevin gönderildi, sonucunu öğretmenin de görüyor.</p>
      <div className="cz-eylem"><button type="button" className="cz-dugme" onClick={onKapat}>Ödevlere dön</button></div>
    </div></div>
  )

  const bos = qs.length - cevapli
  return (
    <div className="cz od-tam"><div className="cz-ekran">
      <header className="cz-ust">
        <button type="button" className="cz-yazi" onClick={onKapat}>{inceleme ? 'Ödevlere dön' : 'Çık'}</button>
        {!inceleme && qs.length > 0 ? <Yol toplam={qs.length} biten={cevapli} /> : <span />}
        <div className="cz-sag">{inceleme ? skor : qs.length > 0 && `${cevapli}/${qs.length}`}</div>
      </header>

      <main className="cz-govde">
        <p className="cz-konu">{sorular.data?.title ?? aktif.odev.title}{inceleme && '. Doğru cevaplar burada gösterilmez.'}</p>
        {sorular.loading ? <p className="cz-konu" role="status">Sorular yükleniyor…</p>
          : sorular.error ? (
            <div className="cz-aciklama"><h2>Sorular gelmedi.</h2><p>Bağlantını kontrol edip yeniden dene.</p><div className="cz-eylem"><button type="button" className="cz-dugme" onClick={() => sorular.reload()}>Yeniden dene</button></div></div>
          ) : !qs.length ? (
            <div className="cz-aciklama"><h2>Bu ödevde şu an soru yok.</h2><p>Öğretmenin güncelleyince burada göreceksin.</p></div>
          ) : (
            <ol className="od-sorular">
              {qs.map((q, i) => (
                <li key={q.id}>
                  <p className="cz-konu">{i + 1}. soru</p>
                  <SoruMetni>{q.question_text}</SoruMetni>
                  <Siklar
                    siklar={q.options.map((o, j) => [HARFLER[j] ?? String(j + 1), String(o)])}
                    secili={cevaplar[q.id] == null ? null : HARFLER[cevaplar[q.id]] ?? String(cevaplar[q.id] + 1)}
                    geri={inceleme} dogruSik={null}
                    onSec={(L) => sec(q.id, HARFLER.includes(L) ? HARFLER.indexOf(L) : Number(L) - 1)}
                  />
                  {!inceleme && <CizimAlani k={kalemlik} soru={q.id} />}
                </li>
              ))}
            </ol>
          )}
      </main>

      {!inceleme && qs.length > 0 && (
        <footer className="cz-alt"><div>
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <button type="button" className="cz-dugme" disabled={!cevapli || gonderiliyor}>{gonderiliyor ? 'Gönderiliyor…' : cevapli ? 'Ödevi gönder' : 'Bir soru cevapla'}</button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="cz-overlay od-ustte" />
              <Dialog.Content className="cz-modal od-ustte">
                <Dialog.Title asChild><h2>Ödevi gönderiyorsun</h2></Dialog.Title>
                <Dialog.Description>{bos > 0 && `${bos} sorun boş, boşlar yanlış sayılır. `}Gönderdikten sonra cevaplarını değiştiremezsin.</Dialog.Description>
                <div className="cz-eylem">
                  <Dialog.Close asChild><button type="button" className="cz-dugme" onClick={gonder}>Gönder</button></Dialog.Close>
                  <Dialog.Close asChild><button type="button" className="cz-yazi">Sorulara dön</button></Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          {bos > 0 && cevapli > 0 && <span>{bos} soru boş</span>}
          <KalemKutusu k={kalemlik} />
        </div></footer>
      )}
    </div></div>
  )
}
