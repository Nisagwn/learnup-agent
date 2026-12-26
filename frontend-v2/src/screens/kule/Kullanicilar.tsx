import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { apiGet, apiPatch, apiPost } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { Icon } from '../../ui'
import { EYLEM_ADI } from '../../lib/types.admin'
import type {
  AdminDenetimYaniti, AdminKullaniciDetayi, AdminKullanicilarYaniti,
  AdminOturumKapatYanit,
  AskiYanit, BasvuruReddetYanit, HesapOlusturYanit, ProfilDuzeltYanit,
  RolDegisYanit, SifreSifirlaYanit, SinifAtaYanit,
} from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import {
  AskiDialog, DenetimAkisi, HesapAcDialog, KullaniciTablosu, ProfilDuzeltDialog,
  RolDegisDialog, RolRozeti, SinifAtaDialog, type RolAdi,
} from '../../components/yonetim'
import { ayrintiyaGit, Bolum, HataEkrani, Masa, Onay, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'
import { AdminOturumBolumu, OturumKapatDialog } from '../../components/oturumlar'

/**
 * KULLANICILAR: hesaplar, roller, onaylar ve sınıf bağları. Arama ve sayfalama sunucudadır; süzgeçler
 * birbirini kapatır (onay bekleyen öğretmen, öğretmen olmak isteyen öğrenci ve askıdaki hesap ayrı kuyruklar).
 */
const SAYFA = 50

export function Kullanicilar() {
  const { user } = useAuth()
  const [rol, setRol] = useState<'hepsi' | RolAdi>('hepsi')
  const [bekleyen, setBekleyen] = useState(false)
  // Öğretmen BAŞVURUSU bekleyen öğrenciler (0021) — is_approved bekleyen öğretmenden AYRI kuyruk.
  const [basvuruBekleyen, setBasvuruBekleyen] = useState(false)
  // Askıdaki hesaplar (0025) — üçüncü ve AYRI kuyruk: onay/başvuru ile karıştırılmaz.
  const [askidakiler, setAskidakiler] = useState(false)
  const [ara, setAra] = useState('')
  const [sorgu, setSorgu] = useState('')
  const [sayfa, setSayfa] = useState(0)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  // Oturum listesi kendi ucundan okunur (detay yanıtının parçası değil) — mutasyondan
  // sonra tazelenmesi için ayrı sayaç.
  const [oturumNonce, setOturumNonce] = useState(0)

  // Arama debounce'u: her tuş vuruşunda sunucuya gitmek hem gereksiz hem de
  // useAsync'in bağımlılık dizisini sürekli tetikler.
  useEffect(() => {
    const t = setTimeout(() => { setSorgu(ara.trim()); setSayfa(0) }, 300)
    return () => clearTimeout(t)
  }, [ara])

  const liste = useAsync<AdminKullanicilarYaniti>(
    () => apiGet('/admin/kullanicilar', {
      ...(rol !== 'hepsi' ? { role: rol } : {}),
      ...(bekleyen ? { role: 'teacher', approved: 'false' } : {}),
      ...(basvuruBekleyen ? { basvuru: 'bekliyor' } : {}),
      ...(askidakiler ? { askida: 'true' } : {}),
      ...(sorgu ? { q: sorgu } : {}),
      limit: SAYFA,
      offset: sayfa * SAYFA,
    }).then(sart('users')),
    // ⚠️ İLKEL bağımlılıklar — nesne geçmek sonsuz refetch üretir (useAsync.ts:19).
    [rol, bekleyen, basvuruBekleyen, askidakiler, sorgu, sayfa],
  )

  const detay = useAsync<AdminKullaniciDetayi | null>(
    () => (seciliId ? apiGet(`/admin/kullanici/${seciliId}`).then(sart('kullanici')) : Promise.resolve(null)),
    [seciliId],
  )

  const denetim = useAsync<AdminDenetimYaniti>(() => apiGet('/admin/denetim', { limit: 12 }), [])

  // Sınıf ataması için onaylı öğretmen listesi — diyalog açıldığında değil, bir kez.
  const ogretmenler = useAsync<AdminKullanicilarYaniti>(
    () => apiGet('/admin/kullanicilar', { role: 'teacher', limit: 200 }),
    [],
  )

  /** Mutasyon sonrası: liste + detay + defter birlikte tazelenir. */
  const tazele = (): void => {
    liste.reload()
    denetim.reload()
    ogretmenler.reload()
    if (seciliId) detay.reload()
  }

  /**
   * Denetim izi tutulamadıysa bunu KULLANICIYA SÖYLE. Sessizce başarı göstermek,
   * izsiz kalmış bir yetki kullanımını normalmiş gibi sunmak olurdu.
   */
  const izUyar = (yazildi: boolean): void => {
    if (!yazildi) {
      toast.warning('İşlem tamam ama denetim defterine yazılamadı.', {
        duration: 9000,
      })
    }
  }

  const onayla = async (k: { id: string; name: string | null }, onayli: boolean): Promise<void> => {
    try {
      const y = await apiPost(`/admin/ogretmen/${k.id}/onay`, { onayli })
      toast.success(onayli ? `${k.name ?? 'Öğretmen'} onaylandı` : `${k.name ?? 'Öğretmen'} onayı kaldırıldı`)
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Onay güncellenemedi')
    }
  }

  const rolDegistir = async (id: string, yeni: RolAdi): Promise<void> => {
    try {
      const y: RolDegisYanit = await apiPost(`/admin/kullanici/${id}/rol`, { rol: yeni })
      // Serbest bırakılan öğrenci sayısı SESSİZ KALMAMALI: bu, geri gelmeyen bir sonuç.
      toast.success(
        y.serbestBirakilanOgrenci > 0
          ? `Rol değişti, ${y.serbestBirakilanOgrenci} öğrencinin sınıf bağı koptu`
          : 'Rol değişti',
        { duration: y.serbestBirakilanOgrenci > 0 ? 8000 : 4000 },
      )
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Rol değiştirilemedi', { duration: 7000 })
    }
  }

  const sinifAta = async (id: string, teacherId: string | null): Promise<void> => {
    try {
      const y: SinifAtaYanit = await apiPost(`/admin/kullanici/${id}/sinif`, { teacherId })
      toast.success(teacherId ? 'Öğrenci sınıfa atandı' : 'Öğrenci sınıftan çıkarıldı')
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Sınıf ataması yapılamadı', { duration: 7000 })
    }
  }

  /* ── Hesap yaşam döngüsü (0025) ── */

  const hesapAc = async (v: {
    email: string; name: string; rol: 'student' | 'teacher'; school: string | null
  }): Promise<void> => {
    try {
      const y: HesapOlusturYanit = await apiPost('/admin/kullanici', v)
      // ⚠️ SMTP yoksa uç 502 döner ve catch'e düşer; buraya gelmişse davet gerçekten gitti.
      toast.success(`${v.name} için davet gönderildi (${v.email})`)
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Davet gönderilemedi', { duration: 9000 })
    }
  }

  const profilDuzelt = async (id: string, yama: Record<string, string | null>): Promise<void> => {
    try {
      const y: ProfilDuzeltYanit = await apiPatch(`/admin/kullanici/${id}`, yama)
      const n = Object.keys(y.degisenler).length
      toast.success(`${n} alan güncellendi`)
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Künye güncellenemedi')
    }
  }

  const sifreSifirla = async (id: string, ad: string | null): Promise<void> => {
    try {
      const y: SifreSifirlaYanit = await apiPost(`/admin/kullanici/${id}/sifre-sifirla`, {})
      toast.success(`Kurtarma bağlantısı ${y.email} adresine gönderildi`)
      izUyar(y.denetimYazildi)
    } catch (e: any) {
      toast.error(e?.message ?? `${ad ?? 'Kullanıcı'} için şifre sıfırlanamadı`, { duration: 9000 })
    }
  }

  const askiDegistir = async (id: string, askida: boolean, neden: string | null): Promise<void> => {
    try {
      const y: AskiYanit = await apiPost(`/admin/kullanici/${id}/aski`, { askida, neden })
      toast.success(
        askida
          ? `Hesap askıya alındı, tüm ekranlar anında kapandı${y.kapatilanOturum > 0 ? `, ${y.kapatilanOturum} oturum kapatıldı` : ''}`
          : 'Askı kaldırıldı, hesap yeniden çalışıyor (yeniden giriş gerekir)',
      )
      izUyar(y.denetimYazildi)
      setOturumNonce((n) => n + 1)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Askı durumu değiştirilemedi', { duration: 7000 })
    }
  }

  /**
   * Kullanıcıyı tüm cihazlarından çıkarır — askı DEĞİL, hesap açık kalır.
   *
   * ⚠️ "0 oturum kapatıldı" BAŞARISIZLIK DEĞİLDİR: defterde kayıt yoksa (hiç giriş
   * yapmamış ya da kayıtlar TTL ile düşmüş) sayı sıfır olur. Yöneticiye bunu olduğu gibi
   * söylüyoruz; "kapatıldı" deyip geçmek, yapılmamış bir işi yapılmış göstermek olurdu.
   */
  const oturumKapat = async (id: string, ad: string | null): Promise<void> => {
    try {
      const y: AdminOturumKapatYanit = await apiPost(`/admin/kullanici/${id}/oturum-kapat`, {})
      toast.success(
        y.kapatilan > 0
          ? `${ad ?? 'Kullanıcı'} ${y.kapatilan} cihazdan çıkarıldı`
          : `${ad ?? 'Kullanıcı'} için defterde açık oturum yoktu, yine de tüm girişler geçersiz sayıldı`,
      )
      izUyar(y.denetimYazildi)
      setOturumNonce((n) => n + 1)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Oturumlar kapatılamadı', { duration: 7000 })
    }
  }

  const basvuruReddet = async (id: string): Promise<void> => {
    try {
      const y: BasvuruReddetYanit = await apiPost(`/admin/basvuru/${id}/reddet`, {})
      toast.success('Başvuru reddedildi, rol değişmedi')
      izUyar(y.denetimYazildi)
      tazele()
    } catch (e: any) {
      toast.error(e?.message ?? 'Başvuru reddedilemedi')
    }
  }

  if (liste.loading && !liste.data) return <PanoIskeleti sutun={2} />

  if (liste.error || !liste.data) return <HataEkrani ne="Kullanıcı listesi" hata={liste.error} yenile={liste.reload} />

  const d = liste.data
  const toplam = d.total ?? null
  const sayfaSayisi = Math.max(1, Math.ceil((toplam ?? 0) / SAYFA))
  const suz = (x: { rol?: 'hepsi' | RolAdi; bekleyen?: boolean; basvuru?: boolean; askida?: boolean } = {}): void => {
    setRol(x.rol ?? 'hepsi'); setBekleyen(x.bekleyen ?? false); setBasvuruBekleyen(x.basvuru ?? false); setAskidakiler(x.askida ?? false); setSayfa(0)
  }
  const suzulu = rol !== 'hepsi' || bekleyen || basvuruBekleyen || askidakiler || Boolean(sorgu)
  const isler = d.bekleyenOnay == null && d.bekleyenBasvuru == null ? null : (d.bekleyenOnay ?? 0) + (d.bekleyenBasvuru ?? 0)
  const kuyruk = ([
    ['Onay bekleyen öğretmen', d.bekleyenOnay, bekleyen, { bekleyen: true }],
    ['Öğretmenlik başvurusu', d.bekleyenBasvuru, basvuruBekleyen, { basvuru: true }],
    ['Askıda', d.askidaSayisi, askidakiler, { askida: true }],
  ] as Array<[string, number | undefined, boolean, Parameters<typeof suz>[0]]>)

  return (
    <Sayfa>
      <PanoBas
        baslik={isler == null ? 'Kullanıcılar' : isler > 0 ? `${isler} kişi onayını bekliyor.` : 'Bekleyen kimse yok.'}
        soz="Hesaplar, roller ve sınıf bağları."
        resim="streak_7"
      />
      <Masa>
        <div className="pn-iki">
          <section className="pn-kart" aria-label="Hesaplar">
            <div className="pn-arac">
              <label className="pn-ara">
                <Icon name="search" size={16} color="currentColor" />
                <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad ya da e-posta ara" aria-label="Ad ya da e-posta ara" />
              </label>
              <HesapAcDialog onKaydet={hesapAc} />
            </div>
            <div className="pn-arac">
              <div className="pn-segment" role="group" aria-label="Rol">
                {([['hepsi', 'Hepsi'], ['student', 'Öğrenci'], ['teacher', 'Öğretmen'], ['admin', 'Yönetici']] as Array<['hepsi' | RolAdi, string]>).map(([v, etiket]) => (
                  <button key={v} type="button" aria-pressed={rol === v && !bekleyen && !basvuruBekleyen && !askidakiler} onClick={() => suz({ rol: v })}>{etiket}</button>
                ))}
              </div>
              {/* Kuyruk düğmesi yalnız içinde biri varken ya da sayısı bilinmiyorken durur. */}
              {kuyruk.filter(([, n, acik]) => acik || n !== 0).map(([etiket, n, acik, x]) => (
                <button key={etiket} type="button" className="pn-cip" aria-pressed={acik} onClick={() => suz(acik ? {} : x)}>{etiket}{n != null && ` (${n})`}</button>
              ))}
            </div>

            <div aria-busy={liste.loading} className={liste.loading ? 'opacity-60' : undefined}>
              {d.users.length > 0 ? (
                <KullaniciTablosu satirlar={d.users} seciliId={seciliId} onSec={(id) => { setSeciliId(id); ayrintiyaGit('ku-ayrinti') }} onOnay={onayla} />
              ) : (
                <div className="pn-bos">
                  <p>{suzulu ? 'Buna uyan hesap yok.' : 'Henüz hesap yok.'}</p>
                  {suzulu && <button type="button" className="pn-btn" onClick={() => { setAra(''); setSorgu(''); suz() }}>Süzgeci temizle</button>}
                </div>
              )}
            </div>
            {sayfaSayisi > 1 ? (
              <nav className="pn-sayfa" aria-label="Hesap sayfaları">
                <button type="button" className="pn-btn" disabled={sayfa === 0} onClick={() => setSayfa((s) => Math.max(0, s - 1))}>Önceki</button>
                <span>{sayfaSayisi} sayfadan {sayfa + 1}., {toplam} hesap</span>
                <button type="button" className="pn-btn" disabled={sayfa + 1 >= sayfaSayisi} onClick={() => setSayfa((s) => s + 1)}>Sonraki</button>
              </nav>
            ) : toplam != null && d.users.length > 0 && <p className="pn-alt mt-3">{toplam} hesap</p>}
          </section>

          <div id="ku-ayrinti">
            <Bolum ne="Hesap bilgisi" gerek={[true]} hata={seciliId ? detay.error : null} yenile={detay.reload}>{() => (
              <KullaniciDetay
                key={seciliId ?? 'yok'}
                detay={seciliId && detay.data?.kullanici.id === seciliId ? detay.data : null}
                yukleniyor={detay.loading && Boolean(seciliId)}
                kendiId={user?.id ?? null}
                ogretmenler={ogretmenler.data?.users ?? []}
                onRol={rolDegistir}
                onSinif={sinifAta}
                onProfil={profilDuzelt}
                onSifre={sifreSifirla}
                onAski={askiDegistir}
                onBasvuruReddet={basvuruReddet}
                onOturumKapat={oturumKapat}
                oturumNonce={oturumNonce}
                onKapat={() => setSeciliId(null)}
              />
            )}</Bolum>
            <Bolum ne="Son işlemler" gerek={[denetim.loading || denetim.data?.defterYok || denetim.data?.kayitlar]} hata={denetim.error} yenile={denetim.reload}>{() => (
              <DenetimAkisi kayitlar={denetim.data?.kayitlar ?? []} defterYok={denetim.data?.defterYok ?? false} yukleniyor={denetim.loading && !denetim.data} />
            )}</Bolum>
          </div>
        </div>
      </Masa>
    </Sayfa>
  )
}

/* ── Seçili kullanıcı ────────────────────────────────────────────────────── */

function KullaniciDetay({
  detay, yukleniyor, kendiId, ogretmenler,
  onRol, onSinif, onProfil, onSifre, onAski, onBasvuruReddet, onOturumKapat, oturumNonce, onKapat,
}: {
  detay: AdminKullaniciDetayi | null
  yukleniyor: boolean
  kendiId: string | null
  ogretmenler: AdminKullanicilarYaniti['users']
  onRol: (id: string, rol: RolAdi) => Promise<void>
  onSinif: (id: string, teacherId: string | null) => Promise<void>
  onProfil: (id: string, yama: Record<string, string | null>) => Promise<void>
  onSifre: (id: string, ad: string | null) => Promise<void>
  onAski: (id: string, askida: boolean, neden: string | null) => Promise<void>
  onBasvuruReddet: (id: string) => Promise<void>
  onOturumKapat: (id: string, ad: string | null) => Promise<void>
  oturumNonce: number
  onKapat: () => void
}) {
  if (yukleniyor) {
    return <section className="pn-kart"><div className="pn-iskelet h-64" /></section>
  }
  if (!detay) {
    return (
      <section className="pn-kart">
        <h2>Bir hesap seç</h2>
        <p className="pn-alt mt-1">Rolünü, sınıfını ve son çalışmalarını burada görür, değiştirirsin.</p>
      </section>
    )
  }

  const k = detay.kullanici
  const kendisiMi = k.id === kendiId

  return (
    <section className="pn-kart">
      <div className="pn-kbas">
        <h2>{k.name ?? 'İsimsiz hesap'}</h2>
        <button type="button" onClick={onKapat} className="pn-yazi">Kapat</button>
      </div>
      <p className="pn-alt break-all">{k.email ?? 'e-postası yok'}</p>
      <div className="ku-cipler">
        <RolRozeti rol={k.role} onaysiz={k.role === 'teacher' && !k.isApproved} />
        {/* Askı rozeti ROLDEN AYRI çizilir: askı bir yetki seviyesi değil, erişim kesmesidir. */}
        {k.askidaMi && (
          <span className="pn-rozet kotu">askıda</span>
        )}
        {detay.basvuru?.durum === 'bekliyor' && (
          <span className="pn-rozet uyari">başvuru bekliyor</span>
        )}
        {kendisiMi && <span className="pn-rozet">bu sensin</span>}
        {k.grade && <span className="pn-rozet">{k.grade}. sınıf</span>}
        {k.school && <span className="pn-rozet">{k.school}</span>}
      </div>

      {/* ── Askı bağlamı ── "hesabım neden kapalı" sorusunun muhatabı ve gerekçesi. */}
      {detay.aski && (
        <div className="ku-bolum">
          <div className="etiket">Askı</div>
          <p className="metin">
            {detay.aski.neden ?? 'Gerekçe yazılmamış.'}
          </p>
          <p className="ku-kilit-not">
            {detay.aski.verenAdi ?? 'Bir yönetici'} tarafından
            {detay.aski.tarih ? ` ${new Date(detay.aski.tarih).toLocaleDateString('tr-TR')} tarihinde` : ''} askıya alındı.
            Verisi, sınıf bağı ve ilerlemesi duruyor.
          </p>
        </div>
      )}

      {/* ── Sınıf bağı ── */}
      <div className="ku-bolum">
        <div className="etiket">Sınıf</div>
        {k.role === 'teacher' ? (
          <p className="metin">
            {k.classCode ? `Kod ${k.classCode}` : 'Sınıf kodu yok'}
            {detay.sinif?.ogrenciSayisi != null && `, ${detay.sinif.ogrenciSayisi} öğrenci`}
          </p>
        ) : k.role === 'student' ? (
          <p className="metin">
            {detay.ogretmen
              ? <>{detay.ogretmen.name ?? 'İsimsiz öğretmen'}{detay.ogretmen.classCode && `, kod ${detay.ogretmen.classCode}`}</>
              : <span className="silik">Sınıfa kayıtlı değil</span>}
          </p>
        ) : (
          <p className="silik">Yöneticinin sınıfı olmaz.</p>
        )}
      </div>

      {/* ── Etkinlik ── (null = HİÇ KAYIT YOK; sıfır basmak "0 doğru yapmış" gibi okunurdu) */}
      <div className="ku-bolum">
        <div className="etiket">Çalışması</div>
        {!detay.etkinlik ? (
          <p className="silik">{detay.etkinlik === undefined ? 'Çalışma bilgisi gelmedi.' : 'Henüz soru çözmemiş.'}</p>
        ) : (
          <div className="ku-aktif-izgara">
            <div className="s"><span>Toplam cevap</span><span>{detay.etkinlik.toplamCevap ?? 'gelmedi'}</span></div>
            <div className="s"><span>Son 7 gün</span><span>{detay.etkinlik.son7Gun ?? 'gelmedi'}</span></div>
            <div className="s"><span>Çalıştığı konu</span><span>{detay.etkinlik.takipEdilenKazanim ?? 'gelmedi'}</span></div>
            <div className="s">
              <span>Son görülme</span>
              <span>{detay.etkinlik.sonGorulme ? new Date(detay.etkinlik.sonGorulme).toLocaleDateString('tr-TR') : 'bilinmiyor'}</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Açık cihazlar ── "hesabım ele geçirildi" şikâyetinin bakılacak tek yeri.
             Askı bölümünün ARDINDA: önce hesabın durumu, sonra nereden girildiği. */}
      <AdminOturumBolumu userId={k.id} nonce={oturumNonce} />

      {/* ── Öğretmen başvurusu (0021) — bağlam + tek tık onay ── */}
      {detay.basvuru && (
        <BasvuruBolumu
          basvuru={detay.basvuru}
          kullanici={k}
          kendisiMi={kendisiMi}
          onOnayla={() => onRol(k.id, 'teacher')}
          onReddet={() => onBasvuruReddet(k.id)}
        />
      )}

      {/* ── Eylemler ── */}
      <div className="ku-eylemler">
        <RolDegisDialog
          kullanici={k}
          kendisiMi={kendisiMi}
          onKaydet={(rol) => onRol(k.id, rol)}
        />
        {k.role === 'student' && (
          <SinifAtaDialog
            kullanici={k}
            mevcutOgretmenId={detay.ogretmen?.id ?? null}
            ogretmenler={ogretmenler}
            onKaydet={(teacherId) => onSinif(k.id, teacherId)}
          />
        )}
        <ProfilDuzeltDialog kullanici={k} onKaydet={(yama) => onProfil(k.id, yama)} />
        <SifreSifirlaDugmesi kullanici={k} onGonder={() => onSifre(k.id, k.name)} />
        {/* Askının HAFİF hâli — çalıntı token şüphesinde doğru araç. Askının SOLUNDA
            duruyor ki yönetici sert olana geçmeden önce bunu görsün. */}
        <OturumKapatDialog ad={k.name} onKapat={() => onOturumKapat(k.id, k.name)} />
        <AskiDialog
          kullanici={k}
          kendisiMi={kendisiMi}
          onKaydet={(askida, neden) => onAski(k.id, askida, neden)}
        />
      </div>

      {/* ── Bu hesap üzerindeki işlemler (denetim izi) ── */}
      {(detay.denetim?.length ?? 0) > 0 && (
        <div className="ku-bolum ku-mini-liste">
          <div className="etiket">Bu hesapta yapılanlar</div>
          {detay.denetim.slice(0, 5).map((x) => (
            <p key={x.id}>{new Date(x.createdAt).toLocaleDateString('tr-TR')}, {EYLEM_ADI[x.eylem] ?? x.eylem}, {x.adminAdi ?? 'yönetici'}</p>
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * Öğretmen başvurusu bölümü — bağlamı (durum · tarih · not) yöneticiye açar ve
 * bekleyen başvuru için TEK TIK onay verir.
 *
 * ⚠️ Onay = MEVCUT rol-değiştirme akışı (`onRol(id, 'teacher')`). Ayrı bir "başvuru
 * onay" ucu YOK: terfi başvuruyu backend'de kapatır (sınıf kodu üretir + is_approved).
 * İyimser güncelleme YOK — buton dönerken devre dışı, sonuç reload ile gelir.
 */
function BasvuruBolumu({ basvuru, kullanici, kendisiMi, onOnayla, onReddet }: {
  basvuru: NonNullable<AdminKullaniciDetayi['basvuru']>
  kullanici: AdminKullaniciDetayi['kullanici']
  kendisiMi: boolean
  onOnayla: () => Promise<void>
  onReddet: () => Promise<void>
}) {
  const [mesgul, setMesgul] = useState(false)
  const [redAcik, setRedAcik] = useState(false)
  const bekliyor = basvuru.durum === 'bekliyor'
  const onaylanabilir = bekliyor && kullanici.role === 'student' && !kendisiMi

  return (
    <div className="ku-bolum">
      <div className="etiket">Öğretmenlik başvurusu</div>
      <div className="ku-cipler" style={{ marginTop: 0 }}>
        {/* Rozet ASLA yalnız renk: kelime + ikon taşır. */}
        {bekliyor ? (
          <span className="pn-rozet uyari">başvuru bekliyor</span>
        ) : basvuru.durum === 'onaylandi' ? (
          <span className="pn-rozet iyi">onaylandı</span>
        ) : (
          <span className="pn-rozet kotu">reddedildi</span>
        )}
        {basvuru.tarih && (
          <span className="pn-alt">
            {new Date(basvuru.tarih).toLocaleDateString('tr-TR')}
          </span>
        )}
      </div>

      {basvuru.not && <p className="ku-basvuru-not">“{basvuru.not}”</p>}

      {onaylanabilir && (
        <>
          <button
            type="button"
            className="dugme az w-full"
            style={{ marginTop: 12 }}
            disabled={mesgul}
            onClick={() => { setMesgul(true); void onOnayla().finally(() => setMesgul(false)) }}
          >
            {mesgul ? 'Onaylanıyor' : 'Öğretmen olarak onayla'}
          </button>
          {/* Reddin karşılığı onaydır: ikisi de kuyruğu kapatır, biri rolü çevirir
              diğeri ÇEVİRMEZ. Red olmadan bekleyen başvuru kuyrukta sonsuza kadar kalıyordu. */}
          <button
            type="button"
            className="pn-btn w-full"
            style={{ marginTop: 8 }}
            disabled={mesgul}
            onClick={() => setRedAcik(true)}
          >
            Başvuruyu reddet
          </button>
          <p className="ku-kilit-not">
            Onaylarsan hesap öğretmen olur, sınıf kodu üretilir ve panel hemen açılır.
            Reddedersen rol değişmez, yalnız başvuru kapanır.
          </p>
          <Onay acik={redAcik} kapat={() => setRedAcik(false)} baslik="Başvuru reddedilsin mi?" eylem="Evet, reddet" yap={onReddet}>
            {kullanici.name ?? 'Bu kişi'} öğrenci hesabıyla devam eder. İsterse yeniden başvurabilir.
          </Onay>
        </>
      )}
    </div>
  )
}

/**
 * Şifre sıfırlama — TEK TIK, onaysız.
 *
 * ⚠️ Yıkıcı değil: kullanıcının mevcut şifresi geçerli kalır, yalnız e-postasına bir
 * kurtarma bağlantısı gider. Bağlantı YÖNETİCİYE GÖSTERİLMEZ (uç onu döndürmüyor) —
 * şifre sıfırlama yetkisi hesaba girme yetkisi değildir.
 */
function SifreSifirlaDugmesi({ kullanici, onGonder }: {
  kullanici: AdminKullaniciDetayi['kullanici']
  onGonder: () => Promise<void>
}) {
  const [mesgul, setMesgul] = useState(false)
  return (
    <button
      type="button"
      className="pn-btn"
      disabled={mesgul || !kullanici.email}
      title={kullanici.email ? `${kullanici.email} adresine kurtarma bağlantısı gönder` : 'Bu hesabın e-postası yok'}
      onClick={() => { setMesgul(true); void onGonder().finally(() => setMesgul(false)) }}
    >
      {mesgul ? 'Gönderiliyor' : 'Şifre bağlantısı gönder'}
    </button>
  )
}
