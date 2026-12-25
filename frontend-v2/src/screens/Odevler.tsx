import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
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
import { SinifKodu } from '../components/SinifKatil'
import { Durum } from '../components/Durum'
import { Siklar, SoruMetni, Yol } from './Coz'
import './odevler.css'

/* ═══════════════════════════════════════════════════════════════════════════
   ÖDEVLER — ipe mandallanmış kâğıtlar. En acil çözülebilir ödev başta ve büyük;
   gönderilenler altta. Menüde yalnız öğretmeni olan öğrencide görünür;
   adresten gelen öğretmensiz öğrenci isterse sınıf kodunu burada yazar.
   · Veri: tek istek GET /assignments (assignments + targeted)
   · Sorular CEVAPSIZ gelir, cevaplar yerelde saklanır (lib/odevCevap.ts), TEK gönderim (onaylı) → puan sunucudan
   · Tarihi olmayan ödevde kalan gün yazılmaz (null ≠ 0); sorusu kalmamış ödev görünür ama çözülmez
   · Süresi geçen ödevi sunucu kabul etmez (409): sona iner, çözülmez, yalnız sorularına bakılır
   · Çözerken soru ekranının sade dili kullanılır (Coz.tsx parçaları, coz.css)
   ═══════════════════════════════════════════════════════════════════════════ */

const HARFLER = ['A', 'B', 'C', 'D', 'E']

type Aktif =
  | { tur: 'sinif'; odev: OdevOzeti; inceleme?: boolean; gecti?: boolean }
  | { tur: 'hedefli'; odev: HedefliSetOzeti; inceleme?: boolean; gecti?: boolean }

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

/** Sunucunun ölçüsü: son tarihin SAATİ geçtiyse gönderim kabul edilmez. */
const gecti = (dueDate: string | null) => !!dueDate && Date.parse(dueDate) < Date.now()

const kalanYaz = (g: number) => ( g === 0 ? 'Son gün bugün' : g === 1 ? 'Son gün yarın' : `${g} gün kaldı`)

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
      ...(v?.assignments ?? []).map((a) => ({ tur: 'sinif' as const, odev: a, inceleme: a.submission != null || gecti(a.dueDate), gecti: a.submission == null && gecti(a.dueDate) })),
      ...(v?.targeted ?? []).map((t) => ({ tur: 'hedefli' as const, odev: t, inceleme: t.status === 'completed' })),
    ]
    return hepsi.find((a) => odevAdi(a) === acik) ?? null
  }, [v, acik])

  // Gövdeye çizilir: ekran geçişi .ekran'a kendi katmanını verir, içeride kalsa menü Çık ve Gönder'in üstüne biner.
  if (aktif) {
    return createPortal(
      <OdevCoz
        key={odevAdi(aktif)}
        aktif={aktif}
        kisi={user?.id ?? ''}
        onGonderildi={() => { gonderildi.current = true }}
        onKapat={kapat}
      />,
      document.body,
    )
  }

  // Kâğıt sırası: çözülebilen en acil sınıf ödevi, sonra öbürleri, sonra sana özel setler; çözülemeyen sona.
  const kagitlar = [
    ...bekleyen.map((a) => ({ id: a.id, ad: a.title, soru: a.soruSayisi, kalan: kalanGun(a.dueDate), son: a.dueDate ? sonTarihMetni(a.dueDate) : null, ozel: false, gecti: gecti(a.dueDate), ac: { tur: 'sinif', odev: a } as Aktif })),
    ...bekleyenHedefli.map((t) => ({ id: t.id, ad: t.title, soru: t.soruSayisi, kalan: null, son: null, ozel: true, gecti: false, ac: { tur: 'hedefli', odev: t } as Aktif })),
  ].map((k) => ({ ...k, cozulur: k.soru > 0 && !k.gecti })).sort((a, b) => +b.cozulur - +a.cozulur)
  const adet = kagitlar.filter((k) => k.cozulur).length
  const sinifsiz = !(v?.teacherId ?? profile?.teacher_id)

  return (
    <div className="od ekran-ust" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <Link to="/" className="ekran-geri yazi-dugme">Bugün’e dön</Link>
      {liste.loading && !v ? <Durum bekle baslik="Ödevlerin yükleniyor…" />
        : !v ? <Durum baslik="Ödevlerin gelmedi." soz="Bağlantını kontrol edip yeniden dene. Yarım kalan cevapların duruyor." eylem="Yeniden dene" yap={liste.reload} />
        : !kagitlar.length && !gecmis.length ? (
          sinifsiz ? (
            <Durum baslik="Ödevler sınıfı olanlara gelir." soz="Bir sınıfta değilsin, bu bir eksik değil: her şeyi tek başına da çalışabilirsin." eylem="Kendin bir konu seç" yap={() => git('/konular')}>
              <div className="od-kod"><p>Öğretmenin bir kod verdiyse buraya yaz.</p><SinifKodu onKatildi={liste.reload} /></div>
            </Durum>
          ) : <Durum baslik="Henüz ödevin yok." soz="Öğretmenin bir ödev gönderince burada asılı durur." eylem="Kendin bir konu seç" yap={() => git('/konular')} />
        ) : (
          <>
            <header>
              <h1 className="b1">{adet === 1 ? 'Bir ödevin var.' : adet ? `${adet} ödevin var.` : kagitlar.length ? 'Çözebileceğin ödev yok.' : 'Bütün ödevlerin tamam.'}</h1>
              <p>{adet ? `${ogretmenAdi ? `${ogretmenAdi} gönderdi. ` : ''}Her ödevi bir kez gönderebilirsin, puanı hemen görürsün.` : 'Öğretmenin yeni bir ödev gönderince burada asılı durur.'}</p>
              {!adet && <button type="button" className="dugme" onClick={() => git('/konular')}>Kendin bir konu seç</button>}
            </header>
            {kagitlar.length > 0 && (
              <ul className="od-ip">
                {kagitlar.map((k, i) => (
                  <li key={k.id} className={cn(i === 0 && k.cozulur && 'one', !k.cozulur && 'bos')}>
                    <article>
                      {k.gecti ? <p className="od-kalan">Süresi geçti</p> : k.kalan != null ? <p className={cn('od-kalan', k.kalan <= 2 && 'acil')}>{kalanYaz(k.kalan)}</p> : k.ozel && <p className="od-kalan">Sana özel</p>}
                      <h2>{k.ad}</h2>
                      <p>{!k.soru ? 'Şu an sorusu yok, öğretmenin güncelleyecek.' : k.gecti ? `Artık gönderilemez.${k.son ? ` Son teslim ${k.son} idi.` : ''}` : `${k.soru} soru${k.son ? `, son teslim ${k.son}` : ''}`}</p>
                      {k.soru > 0 && <button type="button" className={i === 0 && k.cozulur ? 'dugme' : 'yazi-dugme'} aria-label={i === 0 && k.cozulur ? undefined : `${k.ad}: ${k.gecti ? 'sorulara bak' : 'çöz'}`} onClick={() => ac(k.ac)}>{k.gecti ? 'Sorulara bak' : i === 0 ? 'Çözmeye başla' : 'Çöz'}</button>}
                    </article>
                  </li>
                ))}
              </ul>
            )}
            {gecmis.length > 0 && (
              <section className="od-gecmis">
                <h2 className="b2">Gönderdiklerin</h2>
                <ul>
                  {gecmis.map((g) => (
                    <li key={g.anahtar}>
                      <b>{g.skor ? `${g.skor.puan}/${g.skor.max}` : 'Puansız'}</b>
                      <span><strong>{g.ad}</strong>{g.tarih && !Number.isNaN(Date.parse(g.tarih)) && tarihKisa(new Date(g.tarih))}</span>
                      <button type="button" className="yazi-dugme" aria-label={`${g.ad}: sorulara bak`} onClick={() => ac(g.hedef)}>Sorulara bak</button>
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

/* ═══ Çözüm: tek gönderim ve onay ════════════════════════════════════════════ */
function OdevCoz({ aktif, kisi, onGonderildi, onKapat }: { aktif: Aktif; kisi: string; onGonderildi: () => void; onKapat: () => void }) {
  const inceleme = aktif.inceleme === true
  const kalemlik = useKalemlik()
  const yol = aktif.tur === 'sinif'
    ? `/assignments/${aktif.odev.id}/questions`
    : `/assignments/targeted/${aktif.odev.id}/questions`
  const sorular = useAsync<{ title: string; questions: OdevSorusu[] }>(() => apiGet(yol), [yol])
  const [cevaplar, setCevaplar] = useState(() => (inceleme && !aktif.gecti ? {} : odevCevapOku(kisi, odevAdi(aktif))))
  const sec = (soru: string, sik: number) => {
    const yeni = { ...cevaplar, [soru]: sik }
    setCevaplar(yeni)
    odevCevapYaz(kisi, odevAdi(aktif), yeni)
  }
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [sonuc, setSonuc] = useState<{ dogru: number | null; toplam: number } | null>(null)
  const [hata, setHata] = useState<string | null>(null)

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
    setHata(null)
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
      const dogru = r?.correctCount ?? r?.autoScore
      setSonuc({ dogru: dogru == null ? null : Number(dogru), toplam: Number(r?.maxScore ?? qs.length) })
    } catch (e: any) {
      setHata(e?.message ?? 'Biraz sonra yeniden dene.')
    } finally {
      setGonderiliyor(false)
    }
  }

  if (sonuc) return (
    <div className="cz od-tam"><div className="cz-orta">
      <h1>{sonuc.dogru == null ? 'Ödevin gönderildi.' : `${sonuc.toplam} soruda ${sonuc.dogru} doğru.`}</h1>
      <p>{sonuc.dogru == null ? 'Puanın birazdan ödevlerinde görünür.' : 'Ödevin gönderildi, sonucunu öğretmenin de görüyor.'}</p>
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
        <p className="cz-konu">{sorular.data?.title ?? aktif.odev.title}{aktif.gecti ? '. Süresi geçti, artık gönderilemez.' : inceleme && '. Doğru cevaplar burada gösterilmez.'}</p>
        {sorular.loading ? <p className="cz-konu" role="status">Sorular yükleniyor…</p>
          : sorular.error ? (
            <div className="cz-aciklama"><h2>Sorular gelmedi.</h2><p>Bağlantını kontrol edip yeniden dene. Verdiğin cevaplar duruyor.</p><div className="cz-eylem"><button type="button" className="cz-dugme" onClick={() => sorular.reload()}>Yeniden dene</button></div></div>
          ) : !qs.length ? (
            <div className="cz-aciklama"><h2>Bu ödevde şu an soru yok.</h2><p>Öğretmenin güncelleyince burada göreceksin.</p><div className="cz-eylem"><button type="button" className="cz-dugme" onClick={onKapat}>Ödevlere dön</button></div></div>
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
        <footer className="cz-alt">
          {hata && <p className="cz-not od-hata" role="alert">Ödevin gönderilemedi. {hata} Cevapların bu cihazda duruyor.</p>}
        <div>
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
          {bos > 0 && cevapli > 0 && <span className="od-bos">{bos} soru boş</span>}
          <KalemKutusu k={kalemlik} />
        </div></footer>
      )}
    </div></div>
  )
}
