import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { apiGet, apiPatch, apiPost } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { Icon } from '../ui'
import { Gelmedi, sart } from './masa'
import { MathMarkdown } from './MathMarkdown'
import { EYLEM_ADI } from '../lib/types.admin'
import type {
  AdminSoruDetayi, AdminSorularYaniti, KapsamaYaniti, SoruMudahaleYanit,
} from '../lib/types.admin'

/**
 * SORU HAVUZU SEKMELERİ: eksik konular ve soruya tek tek müdahale. Yalnız üretilen sorular; çıkmış soru
 * burada da görünmez. Soru metni düzenlenmez (tekrar kontrolünü ve ölçümü bozar), bozuk soru karantinaya alınır.
 */
const SAYFA = 25
const ZORLUKLAR = ['kolay', 'orta', 'zor'] as const

/** Konuların soru açığı. Sırayı sunucu verir: bekleyeni çok, sorusu az olan önde. */
export function KapsamaSekmesi() {
  const k = useAsync<KapsamaYaniti>(() => apiGet('/admin/havuz/kapsama').then(sart('dersler')), [])
  const [acik, setAcik] = useState<string | null>(null)

  if (k.loading && !k.data) return <section className="pn-kart">{[0, 1, 2, 3].map((i) => <div key={i} className="pn-iskelet mt-3 h-12" />)}</section>
  if (k.error || !k.data) return <section className="pn-kart"><Gelmedi ne="Konular" hata={k.error} yenile={k.reload} /></section>
  const d = k.data

  return (
    <section className="pn-kart" aria-label="Konuların soru durumu">
      <p>
        {d.toplamKonu != null && d.bosKonu != null && `${d.toplamKonu} konudan ${d.bosKonu} tanesinde hiç soru yok. `}
        {d.eslenmemisSoru > 0 && <span className="text-[var(--uyari)]">{d.eslenmemisSoru} soru hiçbir konuya bağlı değil, öğrenciye görünmüyor.</span>}
      </p>
      {d.dersler.length === 0 && <p className="pn-bos">Henüz ders yok.</p>}
      <ul className="mt-4">
        {d.dersler.map((ders) => (
          <li key={ders.subject} className="hm-ders">
            <button type="button" aria-expanded={acik === ders.subject} onClick={() => setAcik((s) => (s === ders.subject ? null : ders.subject))}>
              <b>{ders.subject}</b>
              <span>{[ders.toplam != null && `${ders.toplam} soru`, ders.bosKonu > 0 && `${ders.bosKonu} konu boş`].filter(Boolean).join(', ')}</span>
              <Icon name="chevronDown" size={18} color="currentColor" style={{ transform: acik === ders.subject ? 'rotate(180deg)' : undefined }} />
            </button>
            {acik === ders.subject && (
              <div className="pn-kay">
                <table className="pn-tablo mb-4" style={{ minWidth: 520 }}>
                  <thead><tr><th scope="col">Konu</th><th scope="col">Sınav</th><th scope="col">Soru</th><th scope="col">Kolay, orta, zor</th><th scope="col">Bekleyen</th></tr></thead>
                  <tbody>
                    {(ders.konular ?? []).map((konu) => (
                      <tr key={konu.konuId}>
                        <td><b>{konu.ad}</b></td>
                        <td>{konu.sinav}</td>
                        <td>{konu.toplam === 0 ? <span className="pn-rozet uyari">hiç yok</span> : konu.toplam ?? 'gelmedi'}</td>
                        <td>{konu.toplam > 0 ? `${konu.kolay}, ${konu.orta}, ${konu.zor}` : ''}</td>
                        <td>{konu.talep > 0 ? `${konu.talep} öğrenci` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function SorularSekmesi({ dersler }: { dersler: string[] }) {
  const [subject, setSubject] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [durum, setDurum] = useState<'hepsi' | 'havuzda' | 'karantina' | 'dogrulanmamis'>('havuzda')
  const [ara, setAra] = useState('')
  const [sorgu, setSorgu] = useState('')
  const [sayfa, setSayfa] = useState(0)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  /** Varsayılan TRİYAJ: en riskli önce. 236 soruyu kronolojik gezmek denetim değil
   *  gözden geçirmedir; yönetici kuyruk eritmeli. 'yeni' kronolojik akış için durur. */
  const [sirala, setSirala] = useState<'risk' | 'yeni'>('risk')

  useEffect(() => {
    const t = setTimeout(() => { setSorgu(ara.trim()); setSayfa(0) }, 300)
    return () => clearTimeout(t)
  }, [ara])

  const durumParam =
    durum === 'havuzda' ? { verified: 'true', karantina: 'false' }
      : durum === 'karantina' ? { karantina: 'true' }
        : durum === 'dogrulanmamis' ? { verified: 'false' }
          : {}

  const liste = useAsync<AdminSorularYaniti>(
    () => apiGet('/admin/havuz/sorular', {
      ...(subject ? { subject } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...durumParam,
      ...(sorgu ? { q: sorgu } : {}),
      sirala,
      limit: SAYFA,
      offset: sayfa * SAYFA,
    }).then(sart('sorular')),
    // ⚠️ İLKEL bağımlılıklar — nesne geçmek sonsuz refetch üretir (useAsync.ts:19).
    [subject, difficulty, durum, sorgu, sayfa, sirala],
  )

  const detay = useAsync<AdminSoruDetayi | null>(
    () => (seciliId ? apiGet(`/admin/havuz/soru/${seciliId}`).then(sart('soru')) : Promise.resolve(null)),
    [seciliId],
  )

  const tazele = (): void => { liste.reload(); if (seciliId) detay.reload() }

  const izUyar = (yazildi: boolean): void => {
    if (!yazildi) {
      toast.warning('İşlem tamam ama denetim defterine yazılamadı.', {
        duration: 9000,
      })
    }
  }

  const dogrulama = async (id: string, verified: boolean, neden: string | null): Promise<void> => {
    try {
      const y: SoruMudahaleYanit = await apiPost(`/admin/havuz/soru/${id}/dogrulama`, { verified, neden })
      toast.success(verified ? 'Soru havuza alındı' : 'Soru havuzdan düşürüldü')
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Doğrulama değiştirilemedi')
    }
  }

  const karantina = async (id: string, deger: boolean, neden: string | null): Promise<void> => {
    try {
      const y: SoruMudahaleYanit = await apiPost(`/admin/havuz/soru/${id}/karantina`, { karantina: deger, neden })
      toast.success(deger ? 'Soru karantinaya alındı, artık servis edilmiyor' : 'Soru karantinadan çıkarıldı')
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Karantina değiştirilemedi')
    }
  }

  const etiket = async (id: string, yama: { difficulty?: string | null; kazanimId?: number | null }): Promise<void> => {
    try {
      const y: SoruMudahaleYanit = await apiPatch(`/admin/havuz/soru/${id}`, yama)
      toast.success('Etiket güncellendi')
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Etiket güncellenemedi')
    }
  }

  const d = liste.data
  const sayfaSayisi = Math.max(1, Math.ceil((d?.total ?? 0) / SAYFA))

  const suzulu = Boolean(subject || difficulty || sorgu || durum !== 'havuzda')

  return (
    <>
      <section className="pn-kart" aria-label="Sorular">
        <div className="pn-arac">
          <label className="pn-ara">
            <Icon name="search" size={16} color="currentColor" />
            <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Soru metninde ara" aria-label="Soru metninde ara" />
          </label>
          <select value={subject} onChange={(e) => { setSubject(e.target.value); setSayfa(0) }} aria-label="Ders">
            <option value="">Tüm dersler</option>
            {dersler.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setSayfa(0) }} aria-label="Zorluk">
            <option value="">Her zorluk</option>
            {ZORLUKLAR.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          <select value={sirala} onChange={(e) => { setSirala(e.target.value as 'risk' | 'yeni'); setSayfa(0) }} aria-label="Sıra">
            <option value="risk">Sorunlu olan önce</option>
            <option value="yeni">Yeni olan önce</option>
          </select>
        </div>
        <div className="pn-segment mb-2" role="group" aria-label="Durum">
          {([['havuzda', 'Havuzda'], ['karantina', 'Karantinada'], ['dogrulanmamis', 'Kontrolden geçmeyen'], ['hepsi', 'Hepsi']] as const).map(([v, etiketAdi]) => (
            <button key={v} type="button" aria-pressed={durum === v} onClick={() => { setDurum(v); setSayfa(0) }}>{etiketAdi}</button>
          ))}
        </div>

        {liste.error ? (
          <div className="mt-5"><Gelmedi ne="Sorular" hata={liste.error} yenile={liste.reload} /></div>
        ) : !d ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="pn-iskelet mt-3 h-14" />)
        ) : !d.sorular.length ? (
          <div className="pn-bos">
            <p>{durum === 'karantina' && !subject && !difficulty && !sorgu ? 'Karantinada soru yok.' : suzulu ? 'Buna uyan soru yok.' : 'Havuzda henüz soru yok.'}</p>
            {suzulu && <button type="button" className="pn-btn" onClick={() => { setAra(''); setSorgu(''); setSubject(''); setDifficulty(''); setDurum('havuzda'); setSayfa(0) }}>Süzgeci temizle</button>}
          </div>
        ) : (
          <>
            <ul aria-busy={liste.loading}>
              {d.sorular.map((s) => {
                // Doğruluk oranı ancak yeterli çözümde gelir; gelmediyse yalnız çözüm sayısı yazılır.
                const celiski = s.dogruOrani == null ? null : s.difficulty === 'kolay' && s.dogruOrani < 0.4 ? 'kolay denmiş ama zor çıktı' : s.difficulty === 'zor' && s.dogruOrani > 0.85 ? 'zor denmiş ama kolay çıktı' : null
                return (
                  <li key={s.id}>
                    <button type="button" className="hm-soru-satir" onClick={() => setSeciliId(s.id)}>
                      <span className="line-clamp-2"><b>{s.onizleme}</b></span>
                      <span className="pn-alt">
                        {[s.subject, s.kazanimBaslik ?? 'konusu yok', s.difficulty, s.cozulme > 0 && (s.dogruOrani == null ? `${s.cozulme} kez çözüldü` : `${s.cozulme} çözümde %${Math.round(s.dogruOrani * 100)} doğru`)].filter(Boolean).join(', ')}
                      </span>
                      {(s.karantina || s.verified === false || celiski) && (
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.karantina && <span className="pn-rozet kotu">karantinada</span>}
                          {s.verified === false && <span className="pn-rozet uyari">kontrolden geçmedi</span>}
                          {celiski && <span className="pn-rozet uyari">{celiski}</span>}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
            <nav className="pn-sayfa" aria-label="Soru sayfaları">
              {sayfaSayisi > 1 && <button type="button" className="pn-btn" disabled={sayfa === 0} onClick={() => setSayfa((s) => Math.max(0, s - 1))}>Önceki</button>}
              <span>{sayfaSayisi > 1 && `${sayfaSayisi} sayfadan ${sayfa + 1}., `}{d.total != null && `${d.total} soru`}</span>
              {sayfaSayisi > 1 && <button type="button" className="pn-btn" disabled={sayfa + 1 >= sayfaSayisi} onClick={() => setSayfa((s) => s + 1)}>Sonraki</button>}
            </nav>
          </>
        )}
      </section>

      <SoruCekmecesi
        detay={detay.data?.soru.id === seciliId ? detay.data : null}
        hata={detay.error}
        yenile={detay.reload}
        acik={Boolean(seciliId)}
        onKapat={() => setSeciliId(null)}
        onDogrulama={dogrulama}
        onKarantina={karantina}
        onEtiket={etiket}
      />
    </>
  )
}

/* ── Soru çekmecesi ──────────────────────────────────────────────────────── */

function SoruCekmecesi({ detay, hata, yenile, acik, onKapat, onDogrulama, onKarantina, onEtiket }: {
  detay: AdminSoruDetayi | null
  hata: string | null
  yenile: () => void
  acik: boolean
  onKapat: () => void
  onDogrulama: (id: string, verified: boolean, neden: string | null) => Promise<void>
  onKarantina: (id: string, deger: boolean, neden: string | null) => Promise<void>
  onEtiket: (id: string, yama: { difficulty?: string | null; kazanimId?: number | null }) => Promise<void>
}) {
  const [zorluk, setZorluk] = useState('')
  const [kazanim, setKazanim] = useState('')

  useEffect(() => {
    setZorluk(detay?.soru.difficulty ?? '')
    setKazanim(detay?.soru.kazanimId != null ? String(detay.soru.kazanimId) : '')
  }, [detay?.soru.id, detay?.soru.difficulty, detay?.soru.kazanimId])

  return (
    <Dialog.Root open={acik} onOpenChange={(a) => { if (!a) onKapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="hm-cekmece" aria-describedby={undefined}>
          <div className="hm-c-bas">
            <Dialog.Title asChild><h2>Soru</h2></Dialog.Title>
            <button type="button" className="pn-yazi" onClick={onKapat}>Kapat</button>
          </div>

          {hata || !detay ? (
            <div className="hm-c-govde">{hata ? <Gelmedi ne="Soru" hata={hata} yenile={yenile} /> : <div className="pn-iskelet h-48" role="status" aria-label="Yükleniyor" />}</div>
          ) : (
            <>
              <div className="hm-c-govde">
                <div className="hm-bolum">
                  <div className="baslik">Soru metni</div>
                  {/* Matematik gövdeleri LaTeX içerir — mevcut MathMarkdown ile basılır. */}
                  <div className="hm-soru"><MathMarkdown>{detay.soru.questionText}</MathMarkdown></div>
                </div>

                <div className="hm-bolum">
                  <div className="baslik">Şıklar</div>
                  {Object.entries(detay.soru.options ?? {}).map(([harf, metin]) => (
                    <div key={harf} className={cn('hm-sik', harf === detay.soru.correctOption && 'hm-dogru')}>
                      <span className="harf">{harf}</span>
                      <span><MathMarkdown>{String(metin)}</MathMarkdown></span>
                    </div>
                  ))}
                </div>

                {detay.soru.solution && (
                  <div className="hm-bolum">
                    <div className="baslik">Çözüm</div>
                    <div className="hm-cozum"><MathMarkdown>{detay.soru.solution}</MathMarkdown></div>
                  </div>
                )}

                <div className="hm-bolum">
                  <div className="baslik">Kontroller</div>
                  {!detay.saglik ? <Gelmedi ne="Kontrol sonuçları" yenile={yenile} /> : (
                    <>
                      <Olcu ad="Doğru şık uzunluğundan belli oluyor mu?" iyi={detay.saglik.sikUzunluk == null ? null : detay.saglik.sikUzunluk === 'temiz'} soz={['hayır', 'evet']} />
                      <Olcu ad="Çeldiriciler doğru cevabın çevresinde mi?" iyi={detay.saglik.celdirici == null ? null : detay.saglik.celdirici === 'kusatilmis'} soz={['evet', 'hayır']} />
                      <Olcu ad="Olmayan bir görselden söz ediyor mu?" iyi={detay.saglik.gorseleGonderme == null ? null : !detay.saglik.gorseleGonderme} soz={['hayır', 'evet']} />
                      <Olcu ad="Görsel olmadan çözülemez mi?" iyi={detay.saglik.gorselBagimli == null ? null : !detay.saglik.gorselBagimli} soz={['çözülür', 'çözülemez']} />
                    </>
                  )}
                  {detay.ozgunluk && (
                    <Olcu
                      ad="Başka bir soruya çok benziyor mu?"
                      iyi={detay.ozgunluk.enYakin == null ? null : !detay.ozgunluk.esikAsildi}
                      soz={['hayır', 'evet']}
                      yok="karşılaştıracak soru yok"
                    />
                  )}
                  {detay.ozgunluk?.esikAsildi && <p className="pn-uyari mt-2">Aynı dersteki bir soruya sınırdan fazla benziyor. Karantinaya almayı düşün.</p>}
                </div>

                {/* ── Etiket düzeltme: METİN DEĞİL, yalnız sınıflandırma ── */}
                <div className="hm-bolum">
                  <div className="baslik">Etiketler</div>
                  <label className="pn-alan">
                    <span>Zorluk</span>
                    <select value={zorluk} onChange={(e) => setZorluk(e.target.value)}>
                      <option value="">etiketsiz</option>
                      {ZORLUKLAR.map((z) => <option key={z} value={z}>{z}</option>)}
                    </select>
                  </label>
                  <label className="pn-alan">
                    <span>Konu numarası{detay.soru.kazanimBaslik && `, şu an ${detay.soru.kazanimBaslik}`}</span>
                    <input
                      value={kazanim}
                      onChange={(e) => setKazanim(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="konusu yok"
                      inputMode="numeric"
                    />
                  </label>
                  <button
                    type="button"
                    className="pn-btn mt-3"
                    disabled={
                      zorluk === (detay.soru.difficulty ?? '') &&
                      kazanim === (detay.soru.kazanimId != null ? String(detay.soru.kazanimId) : '')
                    }
                    onClick={() => {
                      const yama: { difficulty?: string | null; kazanimId?: number | null } = {}
                      if (zorluk !== (detay.soru.difficulty ?? '')) yama.difficulty = zorluk || null
                      const mevcutK = detay.soru.kazanimId != null ? String(detay.soru.kazanimId) : ''
                      if (kazanim !== mevcutK) yama.kazanimId = kazanim ? Number(kazanim) : null
                      void onEtiket(detay.soru.id, yama)
                    }}
                  >
                    Etiketleri kaydet
                  </button>
                  <p className="pn-alt mt-3">Soru metni ve şıklar buradan değiştirilemez. Bozuk soruyu karantinaya al.</p>
                </div>

                {(detay.denetim?.length ?? 0) > 0 && (
                  <div className="hm-bolum">
                    <div className="baslik">Bu soruda yapılanlar</div>
                    {detay.denetim.slice(0, 6).map((x) => (
                      <p key={x.id} className="pn-alt">
                        {new Date(x.createdAt).toLocaleDateString('tr-TR')}, {EYLEM_ADI[x.eylem] ?? x.eylem}, {x.adminAdi ?? 'yönetici'}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="hm-c-alt">
                <NedenliDugme
                  etiket={detay.soru.karantina ? 'Karantinadan çıkar' : 'Karantinaya al'}
                  tehlike={!detay.soru.karantina}
                  baslik={detay.soru.karantina ? 'Karantinadan çıkar' : 'Karantinaya al'}
                  aciklama={
                    detay.soru.karantina
                      ? 'Kontrolden geçmişse soru yeniden öğrenciye çıkabilir.'
                      : 'Soru öğrenciye, ödevlere ve tekrarlara artık çıkmaz. Silinmez, istediğin an geri alabilirsin.'
                  }
                  nedenGerekli={!detay.soru.karantina}
                  onOnay={(neden) => onKarantina(detay.soru.id, !detay.soru.karantina, neden)}
                />
                <NedenliDugme
                  etiket={detay.soru.verified ? 'Havuzdan düşür' : 'Havuza al'}
                  tehlike={detay.soru.verified}
                  baslik={detay.soru.verified ? 'Doğrulamayı geri al' : 'Havuza al'}
                  aciklama={
                    detay.soru.verified
                      ? 'Soru kontrolden geçmemiş sayılır ve öğrenciye çıkmaz; kalite oranı da düşer. Tek bir soruyu çekmek için karantinayı kullan.'
                      : 'Kontrolün elediği bu soruyu elle havuza alıyorsun.'
                  }
                  nedenGerekli={false}
                  onOnay={(neden) => onDogrulama(detay.soru.id, !detay.soru.verified, neden)}
                />
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Tek kontrol satırı. `iyi === null` ölçülmedi demektir, iyi sayılmaz. */
function Olcu({ ad, iyi, soz, yok = 'ölçülmedi' }: { ad: string; iyi: boolean | null; soz: [string, string]; yok?: string }) {
  return (
    <div className="hm-olcu">
      <span>{ad}</span>
      <span className={`pn-rozet ${iyi === null ? '' : iyi ? 'iyi' : 'kotu'}`}>{iyi === null ? yok : soz[iyi ? 0 : 1]}</span>
    </div>
  )
}

/** Gerekçeli onay diyaloğu — yıkıcı havuz müdahaleleri tek tıkla olmaz. */
function NedenliDugme({ etiket, baslik, aciklama, tehlike, nedenGerekli, onOnay }: {
  etiket: string
  baslik: string
  aciklama: string
  tehlike: boolean
  nedenGerekli: boolean
  onOnay: (neden: string | null) => Promise<void>
}) {
  const [neden, setNeden] = useState('')
  const [mesgul, setMesgul] = useState(false)

  return (
    <Dialog.Root onOpenChange={(a) => { if (!a) setNeden('') }}>
      <Dialog.Trigger asChild>
        <button type="button" className={cn('pn-btn', tehlike && 'tehlike')}>{etiket}</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" style={{ zIndex: 87 }} />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title asChild><h2>{baslik}</h2></Dialog.Title>
          <Dialog.Description asChild><p>{aciklama}</p></Dialog.Description>
          <input
            value={neden}
            onChange={(e) => setNeden(e.target.value)}
            maxLength={500}
            aria-label="Gerekçe"
            className="mt-4 w-full"
            placeholder={nedenGerekli ? 'Gerekçe yaz (zorunlu)' : 'Gerekçe (istersen)'}
          />
          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className={cn('pn-btn', tehlike && 'tehlike')}
                disabled={mesgul || (nedenGerekli && !neden.trim())}
                onClick={() => {
                  if (nedenGerekli && !neden.trim()) return
                  setMesgul(true)
                  void onOnay(neden.trim() || null).finally(() => setMesgul(false))
                }}
              >
                {etiket}
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
