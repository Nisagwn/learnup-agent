import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import * as Dialog from '@radix-ui/react-dialog'
import { Icon } from '../ui'
import { EYLEM_ADI } from '../lib/types.admin'
import type {
  AdminKullaniciDetayi, AdminKullaniciSatiri, DenetimSatiri,
} from '../lib/types.admin'

/* KULLANICI VE DENETİM PARÇALARI (yalnız yönetici ekranları). Geri dönüşü zor her iş pencerede
   sonucunu önceden yazar ve onay ister. */

export type RolAdi = 'student' | 'teacher' | 'admin'

const ROL_ETIKET: Record<RolAdi, string> = {
  student: 'Öğrenci',
  teacher: 'Öğretmen',
  admin: 'Yönetici',
}

/** Rol rozeti kelimeyle anlatır; onay bekleyen öğretmen ayrı bir rozet daha alır. */
export function RolRozeti({ rol, onaysiz }: { rol: RolAdi; onaysiz?: boolean }) {
  return (
    <>
      <span className="pn-rozet">{(ROL_ETIKET[rol] ?? 'rolü bilinmiyor').toLocaleLowerCase('tr-TR')}</span>
      {onaysiz && <span className="pn-rozet uyari">onay bekliyor</span>}
    </>
  )
}

/** Sınıf sütunu — role göre kod / öğrenci sayısı / başvuru işareti. */
function sinifHucresi(k: AdminKullaniciSatiri): ReactNode {
  if (k.role === 'teacher') {
    return [k.classCode && `kod ${k.classCode}`, k.isApproved && k.ogrenciSayisi != null && `${k.ogrenciSayisi} öğrenci`].filter(Boolean).join(', ') || 'kodu yok'
  }
  if (k.role === 'student') return k.basvuruDurumu === 'bekliyor' ? 'öğretmenlik başvurusu var' : ''
  return ''
}

/* ── Kullanıcı tablosu ───────────────────────────────────────────────────── */

export function KullaniciTablosu({ satirlar, seciliId, onSec, onOnay }: {
  satirlar: AdminKullaniciSatiri[]
  seciliId: string | null
  onSec: (id: string) => void
  onOnay: (k: AdminKullaniciSatiri, onayli: boolean) => Promise<void>
}) {
  return (
    <div className="pn-kay">
      <table className="pn-tablo" style={{ minWidth: 600 }}>
        <thead>
          <tr>
            <th scope="col">Hesap</th>
            <th scope="col">Rol</th>
            <th scope="col">Sınıf</th>
            <th scope="col"><span className="sr-only">İşlem</span></th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map((k) => {
            const secili = k.id === seciliId
            const onayBekliyor = k.role === 'teacher' && !k.isApproved
            return (
              <tr key={k.id} aria-selected={secili} className={secili ? 'ku-secili' : undefined}>
                <td>
                  {/* Tıklanabilir <button>, tıklanabilir <tr> DEĞİL: Tab+Enter doğal çalışsın. */}
                  <button type="button" className="ku-ad" aria-label={`${k.name ?? 'İsimsiz hesap'}, hesabı aç`} onClick={() => onSec(k.id)}>
                    <b>{k.name ?? 'İsimsiz hesap'}</b>
                    <span>{k.email ?? 'e-postası yok'}</span>
                  </button>
                </td>
                <td>
                  <span className="inline-flex flex-wrap gap-1.5">
                    <RolRozeti rol={k.role} onaysiz={onayBekliyor} />
                    {/* Askı rozeti ROLDEN AYRI (0025): askı bir yetki seviyesi değil,
                        erişimin tümden kesilmesidir. Rol rozetine gömmek ikisini karıştırırdı. */}
                    {k.askidaMi && <span className="pn-rozet kotu">askıda</span>}
                  </span>
                </td>
                <td>{sinifHucresi(k)}</td>
                <td className="sag">
                  {k.role === 'teacher' && <OnayDugmesi kullanici={k} onOnay={onOnay} />}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Onay düğmesi.
 *
 * ⚠️ ONAYI GERİ ALMAK YIKICIDIR ve bu yüzden diyalogdan geçer: onayı düşen
 * öğretmen bir sonraki istekte (en geç 60 sn) bütün sınıfını kaybeder. Onay
 * VERMEK yıkıcı değil — tek tık, diyalog yok (satır-içi "Onayla").
 */
function OnayDugmesi({ kullanici, onOnay }: {
  kullanici: AdminKullaniciSatiri
  onOnay: (k: AdminKullaniciSatiri, onayli: boolean) => Promise<void>
}) {
  const [mesgul, setMesgul] = useState(false)

  if (!kullanici.isApproved) {
    return (
      <button
        type="button"
        className="dugme az"
        disabled={mesgul}
        onClick={() => { setMesgul(true); void onOnay(kullanici, true).finally(() => setMesgul(false)) }}
      >
        {mesgul ? 'Onaylanıyor' : 'Onayla'}
      </button>
    )
  }

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="pn-btn">Onayı kaldır</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>Onay kaldırılsın mı?</Dialog.Title>
          <Dialog.Description className="aciklama">
            <strong>{kullanici.name ?? 'Bu öğretmen'}</strong> en geç 60 saniye içinde
            öğretmen panelinden çıkar: sınıf listesi, ısı haritası ve öğrenci analizleri
            erişilemez olur. Öğrenciler sınıfta kalır, bağ kopmaz, yalnız görüş kapanır.
          </Dialog.Description>
          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className="pn-btn tehlike"
                disabled={mesgul}
                onClick={() => { setMesgul(true); void onOnay(kullanici, false).finally(() => setMesgul(false)) }}
              >
                Onayı kaldır
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ── Rol değiştirme ──────────────────────────────────────────────────────── */

/**
 * Rol değiştirme diyaloğu.
 *
 * ⚠️ SONUÇLARI ÖNCEDEN YAZAR. Rol değişimi geri alınabilir görünür ama değildir:
 * öğretmenlikten düşen hesabın sınıfı BOŞALIR ve o bağlar geri gelmez. Yönetici
 * bunu onaydan SONRA öğrenmemeli.
 */
export function RolDegisDialog({ kullanici, kendisiMi, onKaydet }: {
  kullanici: AdminKullaniciDetayi['kullanici']
  kendisiMi: boolean
  onKaydet: (rol: RolAdi) => Promise<void>
}) {
  const [hedef, setHedef] = useState<RolAdi>(kullanici.role)
  const [mesgul, setMesgul] = useState(false)
  const degisti = hedef !== kullanici.role

  if (kendisiMi) {
    return (
      <p className="ku-kilit-kutu">
        Kendi rolünü değiştiremezsin. Bunu başka bir yönetici yapmalı.
      </p>
    )
  }

  const uyari = uyariMetni(kullanici, hedef)

  return (
    <Dialog.Root onOpenChange={(a) => { if (!a) setHedef(kullanici.role) }}>
      <Dialog.Trigger asChild>
        <button type="button" className="pn-btn">Rolü değiştir</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>Rol değiştir</Dialog.Title>
          <Dialog.Description className="aciklama">
            <strong>{kullanici.name ?? kullanici.email ?? 'Bu hesap'}</strong> şu an{' '}
            {ROL_ETIKET[kullanici.role]}.
          </Dialog.Description>

          <div className="pn-segment genis">
            {(['student', 'teacher', 'admin'] as RolAdi[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={hedef === r}
                className={hedef === r ? 'aktif' : undefined}
                onClick={() => setHedef(r)}
              >
                {ROL_ETIKET[r]}
              </button>
            ))}
          </div>

          {uyari && <p className="uyari-kutu">{uyari}</p>}

          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className="dugme az"
                disabled={!degisti || mesgul}
                onClick={() => {
                  if (!degisti) return
                  setMesgul(true)
                  void onKaydet(hedef).finally(() => setMesgul(false))
                }}
              >
                {ROL_ETIKET[hedef]} yap
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Geçişin gerçek bedelini onaydan ÖNCE yazar — sürpriz bırakmaz. */
function uyariMetni(k: AdminKullaniciDetayi['kullanici'], hedef: RolAdi): string | null {
  if (hedef === k.role) return null
  if (k.role === 'teacher') {
    const n = k.ogrenciSayisi ?? 0
    return n > 0
      ? `Bu hesap öğretmenlikten çıkacağı için sınıfındaki ${n} öğrencinin bağı kopar ve ` +
        `sınıf kodu (${k.classCode ?? 'yok'}) geçersiz olur. Öğrencilerin verisi silinmez, ` +
        'ama yeniden bir sınıfa katılmaları gerekir.'
      : `Sınıf kodu (${k.classCode ?? 'yok'}) geçersiz olacak.`
  }
  if (hedef === 'teacher') {
    return 'Hesaba yeni bir sınıf kodu üretilecek ve doğrudan onaylı sayılacak, ' +
      'öğretmen panelini hemen kullanmaya başlar.'
  }
  if (hedef === 'admin') {
    return 'Yönetici hesap açar, rol değiştirir, hesap askıya alır, her sınıfa öğretmen adına ' +
      'girip ödev atayabilir ve havuzdan soru düşürebilir. Bu yetkiyi geri almak için başka ' +
      'bir yöneticiye ihtiyaç duyulur.'
  }
  return null
}

/* ── Hesap yaşam döngüsü (0025) ──────────────────────────────────────────── */

/**
 * ASKI — hesabı durdurur, SİLMEZ.
 *
 * ⚠️ Kalıcı silme bilinçli olarak yok (kullanıcı kararı 2026-07-24): yanlış askı bir
 * özür, yanlış silme onarılamaz bir kayıptır. Askı hiçbir sınıf/öğretmen bağını
 * koparmaz; kaldırıldığı an kullanıcı bıraktığı yerden devam eder.
 *
 * ⚠️ GEREKÇE ZORUNLU. "Hesabım neden kapalı?" sorusunun cevabı defterde yazmıyorsa
 * askı, keyfî bir kapatmadan ayırt edilemez.
 */
export function AskiDialog({ kullanici, kendisiMi, onKaydet }: {
  kullanici: AdminKullaniciDetayi['kullanici']
  kendisiMi: boolean
  onKaydet: (askida: boolean, neden: string | null) => Promise<void>
}) {
  const [neden, setNeden] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const askida = kullanici.askidaMi

  if (kendisiMi) {
    return (
      <p className="ku-kilit-not">
        Kendi hesabını askıya alamazsın, yoksa geri dönüş yolun kalmaz.
      </p>
    )
  }

  return (
    <Dialog.Root onOpenChange={(a) => { if (!a) setNeden('') }}>
      <Dialog.Trigger asChild>
        <button type="button" className={askida ? 'pn-btn' : 'pn-btn tehlike'}>
          {askida ? 'Askıyı kaldır' : 'Askıya al'}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>{askida ? 'Askıyı kaldır' : 'Hesabı askıya al'}</Dialog.Title>
          <Dialog.Description className="aciklama">
            {askida ? (
              <><strong>{kullanici.name ?? 'Bu hesap'}</strong> yeniden giriş yapabilecek ve bıraktığı
              yerden devam edecek.</>
            ) : (
              <><strong>{kullanici.name ?? 'Bu hesap'}</strong> giriş yapabilir ama hiçbir ekranı
              açamaz. Verisi, sınıf bağı ve ilerlemesi olduğu gibi kalır.</>
            )}
          </Dialog.Description>

          {!askida && (
            <label className="pn-alan">
              <span>
                Gerekçe (zorunlu)
              </span>
              <input
                value={neden}
                onChange={(e) => setNeden(e.target.value)}
                maxLength={500}
                placeholder="Örn. tekrarlanan kötüye kullanım bildirimi"
              />
            </label>
          )}

          {!askida && (
            <p className="uyari-kutu">
              Hesap silinmez, istediğin an askıyı kaldırabilirsin. Gerekçe denetim defterine yazılır.
            </p>
          )}

          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className={askida ? 'dugme az' : 'pn-btn tehlike'}
                disabled={mesgul || (!askida && !neden.trim())}
                onClick={() => {
                  if (!askida && !neden.trim()) return
                  setMesgul(true)
                  void onKaydet(!askida, askida ? null : neden.trim()).finally(() => setMesgul(false))
                }}
              >
                {askida ? 'Askıyı kaldır' : 'Askıya al'}
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Künye düzeltme — YETKİ alanları (rol/onay/sınıf) buradan YAZILMAZ, ayrı uçları var. */
export function ProfilDuzeltDialog({ kullanici, onKaydet }: {
  kullanici: AdminKullaniciDetayi['kullanici']
  onKaydet: (yama: Record<string, string | null>) => Promise<void>
}) {
  const bosla = (): Record<string, string> => ({
    name: kullanici.name ?? '',
    school: kullanici.school ?? '',
    grade: kullanici.grade ?? '',
    student_class: kullanici.studentClass ?? '',
  })
  const [form, setForm] = useState(bosla)
  const [mesgul, setMesgul] = useState(false)

  const alanlar: Array<[keyof ReturnType<typeof bosla>, string]> = [
    ['name', 'Ad'],
    ['school', 'Okul'],
    ['grade', 'Sınıf düzeyi'],
    ['student_class', 'Şube'],
  ]

  return (
    <Dialog.Root onOpenChange={(a) => { if (a) setForm(bosla()) }}>
      <Dialog.Trigger asChild>
        <button type="button" className="pn-btn">Bilgilerini düzelt</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>Bilgilerini düzelt</Dialog.Title>
          <Dialog.Description className="aciklama">
            Adı, okulu ve sınıfı. Rol, onay ve öğretmen bağı buradan değişmez.
          </Dialog.Description>

          <div style={{ marginTop: 12 }}>
            {alanlar.map(([alan, etiket]) => (
              <label key={alan} className="pn-alan">
                <span>
                  {etiket}
                </span>
                <input
                  value={form[alan]}
                  onChange={(e) => setForm((f) => ({ ...f, [alan]: e.target.value }))}
                  maxLength={200}
                />
              </label>
            ))}
          </div>

          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className="dugme az"
                disabled={mesgul}
                onClick={() => {
                  setMesgul(true)
                  // Boş string → null: "temizle" ile "dokunma" ayrımını sunucu yapar,
                  // iki farklı "boş" değeri taşımayız.
                  const yama = Object.fromEntries(
                    Object.entries(form).map(([k, v]) => [k, v.trim() || null]),
                  )
                  void onKaydet(yama).finally(() => setMesgul(false))
                }}
              >
                Kaydet
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Davetle hesap açma — şifre YÖNETİCİ TARAFINDAN BELİRLENMEZ, davet bağlantısı gider. */
export function HesapAcDialog({ onKaydet }: {
  onKaydet: (veri: { email: string; name: string; rol: 'student' | 'teacher'; school: string | null }) => Promise<void>
}) {
  const bos = { email: '', name: '', rol: 'student' as 'student' | 'teacher', school: '' }
  const [f, setF] = useState(bos)
  const [mesgul, setMesgul] = useState(false)
  const gecerli = f.email.includes('@') && f.name.trim().length > 0

  const alan = (etiket: string, deger: string, yaz: (v: string) => void, tur = 'text'): ReactNode => (
    <label className="pn-alan">
      <span>
        {etiket}
      </span>
      <input
        type={tur}
        value={deger}
        onChange={(e) => yaz(e.target.value)}
        maxLength={200}
      />
    </label>
  )

  return (
    <Dialog.Root onOpenChange={(a) => { if (a) setF(bos) }}>
      <Dialog.Trigger asChild>
        <button type="button" className="dugme az">
          Hesap aç
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>Hesap aç</Dialog.Title>
          <Dialog.Description className="aciklama">
            Kullanıcıya davet e-postası gider ve şifresini kendisi kurar. Yönetici hiçbir an
            şifreyi görmez.
          </Dialog.Description>

          <div className="pn-segment genis">
            {(['student', 'teacher'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={f.rol === r}
                className={f.rol === r ? 'aktif' : undefined}
                onClick={() => setF((x) => ({ ...x, rol: r }))}
              >
                {r === 'student' ? 'Öğrenci' : 'Öğretmen'}
              </button>
            ))}
          </div>

          {alan('E-posta', f.email, (v) => setF((x) => ({ ...x, email: v })), 'email')}
          {alan('Ad', f.name, (v) => setF((x) => ({ ...x, name: v })))}
          {alan('Okul (isteğe bağlı)', f.school, (v) => setF((x) => ({ ...x, school: v })))}

          {f.rol === 'teacher' && (
            <p className="uyari-kutu">
              Öğretmen hesabına sınıf kodu üretilir ve doğrudan onaylı açılır, davet kabul
              edilir edilmez panele girebilir.
            </p>
          )}

          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className="dugme az"
                disabled={!gecerli || mesgul}
                onClick={() => {
                  if (!gecerli) return
                  setMesgul(true)
                  void onKaydet({
                    email: f.email.trim().toLowerCase(),
                    name: f.name.trim(),
                    rol: f.rol,
                    school: f.school.trim() || null,
                  }).finally(() => setMesgul(false))
                }}
              >
                Davet gönder
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ── Sınıf ataması ───────────────────────────────────────────────────────── */

/**
 * Öğrenciyi bir öğretmene bağlar/çıkarır.
 *
 * ⚠️ Bu, öğretmenin YAPAMADIĞI iş. /teacher/ogrenci başka sınıftaki öğrenciyi
 * reddediyor: devir meşru olabilir ama kararı devralan öğretmen veremez.
 */
export function SinifAtaDialog({ kullanici, mevcutOgretmenId, ogretmenler, onKaydet }: {
  kullanici: AdminKullaniciDetayi['kullanici']
  mevcutOgretmenId: string | null
  ogretmenler: AdminKullaniciSatiri[]
  onKaydet: (teacherId: string | null) => Promise<void>
}) {
  const [hedef, setHedef] = useState<string | null>(mevcutOgretmenId)
  const [ara, setAra] = useState('')
  const [mesgul, setMesgul] = useState(false)

  const liste = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase('tr')
    // Onaysız öğretmen listede YOK: ona atanan öğrenci hiçbir panelde görünmez,
    // çünkü öğretmen /teacher/* uçlarından 403 alıyor. Sunucu da reddediyor;
    // burada göstermek, reddedilecek bir seçeneği sunmak olurdu.
    const uygun = ogretmenler.filter((o) => o.isApproved)
    if (!q) return uygun.slice(0, 60)
    return uygun
      .filter((o) => `${o.name ?? ''} ${o.email ?? ''} ${o.classCode ?? ''}`.toLocaleLowerCase('tr').includes(q))
      .slice(0, 60)
  }, [ogretmenler, ara])

  const degisti = hedef !== mevcutOgretmenId

  return (
    <Dialog.Root onOpenChange={(a) => { if (!a) { setHedef(mevcutOgretmenId); setAra('') } }}>
      <Dialog.Trigger asChild>
        <button type="button" className="pn-btn">Sınıfa ata</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere ku-genis">
          <Dialog.Title>Sınıf ataması</Dialog.Title>
          <Dialog.Description className="aciklama">
            <strong>{kullanici.name ?? 'Bu öğrenci'}</strong> hangi öğretmenin sınıfında olsun?
          </Dialog.Description>

          <label className="pn-ara mt-4 !flex-none">
            <Icon name="search" size={14} color="currentColor" style={{ opacity: 0.55 }} />
            <input
              value={ara}
              onChange={(e) => setAra(e.target.value)}
              placeholder="Öğretmen adı, e-posta ya da kod"
              aria-label="Öğretmen ara"
            />
          </label>

          <div className="ku-secenek-liste">
            <SecenekSatiri
              secili={hedef === null}
              onSec={() => setHedef(null)}
              baslik="Sınıfsız"
              alt="Öğrenci hiçbir öğretmene bağlı olmaz."
            />
            {liste.map((o) => (
              <SecenekSatiri
                key={o.id}
                secili={hedef === o.id}
                onSec={() => setHedef(o.id)}
                baslik={o.name ?? o.email ?? 'İsimsiz öğretmen'}
                alt={[o.classCode ?? 'kodu yok', o.ogrenciSayisi != null && `${o.ogrenciSayisi} öğrenci`, o.school].filter(Boolean).join(', ')}
                isaret={o.id === mevcutOgretmenId ? 'şu anki' : undefined}
              />
            ))}
            {!liste.length && (
              <p className="pn-alt p-3">
                Onaylı öğretmen bulunamadı.
              </p>
            )}
          </div>

          <div className="dugmeler">
            <Dialog.Close asChild>
              <button type="button" className="pn-btn">Vazgeç</button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <button
                type="button"
                className="dugme az"
                disabled={!degisti || mesgul}
                onClick={() => {
                  if (!degisti) return
                  setMesgul(true)
                  void onKaydet(hedef).finally(() => setMesgul(false))
                }}
              >
                Kaydet
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SecenekSatiri({ secili, onSec, baslik, alt, isaret }: {
  secili: boolean; onSec: () => void; baslik: string; alt: string; isaret?: string
}) {
  return (
    <button
      type="button"
      onClick={onSec}
      aria-pressed={secili}
      className="ku-secenek"
    >
      {/* Seçim asla YALNIZ renkle işaretlenmez — ikon da taşır (görünürlük değişir, yer sabit). */}
      <span className="tik" style={{ visibility: secili ? 'visible' : 'hidden' }}>
        <Icon name="check" size={14} color="currentColor" />
      </span>
      <span className="govde">
        <span className="b">{baslik}</span>
        <span className="a">{alt}</span>
      </span>
      {isaret && <span className="isaret">{isaret}</span>}
    </button>
  )
}

/* ── Denetim akışı ───────────────────────────────────────────────────────── */

export function DenetimAkisi({ kayitlar, defterYok, yukleniyor }: {
  kayitlar: DenetimSatiri[]
  defterYok: boolean
  yukleniyor: boolean
}) {
  return (
    <section className="pn-kart" aria-labelledby="ku-son">
      <div className="pn-kbas"><h2 id="ku-son">Son işlemler</h2><Link to="/kule/denetim" className="pn-yazi">Tümünü gör</Link></div>
      {/* "Kayıt tutulmuyor" ile "hiç işlem yok" ayrı şeyler; karıştırılırsa izsiz işler temiz görünür. */}
      {yukleniyor ? <div className="pn-iskelet h-32" />
        : defterYok ? <p className="pn-uyari">İşlemler şu an kaydedilmiyor. Denetim defteri henüz kurulmamış.</p>
          : !kayitlar.length ? <p className="pn-alt">Henüz bir işlem yapılmadı.</p>
            : (
              <ul className="or-liste">
                {kayitlar.slice(0, 6).map((d) => {
                  const ozet = detayOzeti(d)
                  return (
                    <li key={d.id}>
                      <b>{EYLEM_ADI[d.eylem] ?? d.eylem}{d.hedefAdi && `, ${d.hedefAdi}`}</b>
                      <span className="pn-alt">{[ozet, d.adminAdi ?? 'yönetici', tarihSaat(d.createdAt)].filter(Boolean).join(', ')}</span>
                    </li>
                  )
                })}
              </ul>
            )}
    </section>
  )
}

/** 24 Aralık 18.20; okunamayan tarih boş kalır. */
export const tarihSaat = (iso: string | null | undefined): string | null => {
  const d = new Date(iso ?? NaN)
  return Number.isNaN(+d) ? null : d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

/**
 * Ham jsonb'yi okunur tek satıra indirir — yönetici ham anahtar okumasın.
 *
 * Eylem başına serbest şema olduğu için tek tek ele alınır; tanımadığı eylemde
 * `null` döner ve satır yalnız eylem adıyla çizilir (uydurma özet YOK).
 */
export function detayOzeti(d: DenetimSatiri): string | null {
  const x = d.detay ?? {}
  const rolSoz = (v: unknown): string => (ROL_ETIKET[v as RolAdi] ?? String(v ?? 'bilinmiyor')).toLocaleLowerCase('tr-TR')
  const s = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

  switch (d.eylem) {
    case 'rol_degis': {
      const n = Number(x.serbestBirakilanOgrenci ?? 0)
      return `${rolSoz(x.oncekiRol)} iken ${rolSoz(x.yeniRol)} oldu${n > 0 ? `, ${n} öğrenci serbest bırakıldı` : ''}`
    }
    case 'ogretmen_onay':
      return x.onayli === true ? 'onaylandı' : x.onayli === false ? 'onay kaldırıldı' : null
    case 'sinif_ata':
      return x.yeniOgretmenId ? 'sınıfa atandı' : 'yeniOgretmenId' in x ? 'sınıftan çıkarıldı' : null
    case 'gorev_yeniden':
      return `${x.kind ?? 'iş'}, ${x.akisaItildi === true ? 'hemen başladı' : 'sıraya alındı'}`
    case 'gorev_iptal':
      return `${x.kind ?? 'iş'} iptal edildi`
    case 'hesap_olustur':
      return `${x.rol ?? ''}, ${s(x.email) ?? ''}`.trim() || null
    case 'profil_duzelt': {
      const alanlar = Object.keys((x.degisenler as Record<string, unknown>) ?? {})
      return alanlar.length ? alanlar.join(', ') : null
    }
    case 'sifre_sifirla':
      return s(x.email)
    case 'hesap_askiya':
      return s(x.neden) ?? 'gerekçe yazılmadı'
    case 'hesap_geri_al':
      return 'erişim geri verildi'
    case 'basvuru_reddet':
      return s(x.not)
    case 'soru_dogrulama':
      return `${x.yeni === true ? 'havuza alındı' : 'havuzdan düşürüldü'}${s(x.neden) ? `, ${s(x.neden)}` : ''}`
    case 'soru_karantina':
      return `${x.karantina === true ? 'karantinaya alındı' : 'karantinadan çıkarıldı'}${s(x.neden) ? `, ${s(x.neden)}` : ''}`
    case 'soru_etiket': {
      const alanlar = Object.keys((x.degisenler as Record<string, unknown>) ?? {})
      return alanlar.length ? alanlar.join(', ') : null
    }
    case 'uretim_tetik':
      return [s(x.kazanimBaslik), x.adet != null && `${x.adet} soru`, s(x.difficulty)].filter(Boolean).join(', ') || null
    case 'esik_degis':
      return [s(x.subject), x.yeni != null && `${x.onceki ?? 'ortak sınır'} yerine ${x.yeni}`].filter(Boolean).join(', ') || null
    case 'eval_tetik':
      return null
    case 'onbellek_dus':
      return null
    case 'ogretmen_adina_odev':
      return x.tur === 'hedefli_set'
        ? `${x.ogrenciAdi ?? 'tek öğrenci'} için${x.soruAdedi != null ? ` ${x.soruAdedi} soru` : ''}`
        : ['sınıf ödevi', s(x.baslik), x.soruAdedi != null && `${x.soruAdedi} soru`].filter(Boolean).join(', ')
    case 'ogretmen_adina_ogrenci':
      return `${x.ogrenciAdi ?? 'öğrenci'}, ${x.islem === 'cikar' ? 'sınıftan çıkarıldı' : 'sınıfa eklendi'}`
    default:
      return null
  }
}
