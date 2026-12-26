import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiGet } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { Icon } from '../../ui'
import type { AdminKullanicilarYaniti } from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { HataEkrani, Masa, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'

/**
 * SINIFLAR: yönetici bir öğretmenin sınıfına buradan girer (?ogretmenId). Onaysız ya da askıdaki
 * öğretmenin sınıfı açılamaz; satır görünür kalır, sebebini ve nereden çözüleceğini söyler.
 */
const SAYFA = 100

export function Siniflar() {
  const nav = useNavigate()
  const [ara, setAra] = useState('')
  const [sorgu, setSorgu] = useState('')
  const [yalnizDolu, setYalnizDolu] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSorgu(ara.trim()), 300)
    return () => clearTimeout(t)
  }, [ara])

  const liste = useAsync<AdminKullanicilarYaniti>(
    () => apiGet('/admin/kullanicilar', { role: 'teacher', limit: SAYFA, ...(sorgu ? { q: sorgu } : {}) }).then(sart('users')),
    [sorgu],
  )

  const ogretmenler = useMemo(() => {
    const hepsi = liste.data?.users ?? []
    return yalnizDolu ? hepsi.filter((o) => (o.ogrenciSayisi ?? 0) > 0) : hepsi
  }, [liste.data, yalnizDolu])

  if (liste.loading && !liste.data) return <PanoIskeleti sutun={1} />

  if (liste.error || !liste.data) return <HataEkrani ne="Öğretmenler" hata={liste.error} yenile={liste.reload} />

  const suzulu = Boolean(sorgu || yalnizDolu)
  return (
    <Sayfa>
      <PanoBas baslik="Kimin sınıfına bakalım?" soz="Bir öğretmen seç, sınıfını onun gözüyle aç. Bakmak iz bırakmaz, yaptığın değişiklikler onun adına kaydedilir." resim="bloom_80" />
      <Masa>
        <section className="pn-kart" aria-label="Öğretmenler">
          <div className="pn-arac">
            <label className="pn-ara">
              <Icon name="search" size={16} color="currentColor" />
              <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad ya da e-posta ara" aria-label="Öğretmen ara" />
            </label>
            <button type="button" aria-pressed={yalnizDolu} className="pn-cip" onClick={() => setYalnizDolu((v) => !v)}>Yalnız öğrencisi olanlar</button>
          </div>

          {ogretmenler.length === 0 ? (
            suzulu ? (
              <div className="pn-bos">
                <p>Buna uyan öğretmen yok.</p>
                <button type="button" className="pn-btn" onClick={() => { setAra(''); setSorgu(''); setYalnizDolu(false) }}>Süzgeci temizle</button>
              </div>
            ) : (
              <div className="pn-bos">
                <b>Henüz öğretmen hesabı yok</b>
                <p>Kullanıcılar ekranından bir öğretmen hesabı açabilirsin.</p>
                <button type="button" className="dugme az" onClick={() => nav('/kule/kullanicilar')}>Kullanıcılara git</button>
              </div>
            )
          ) : (
            <ul className="sn-liste">
              {ogretmenler.map((o) => {
                const engel = o.askidaMi ? 'Hesabı askıda' : !o.isApproved ? 'Onay bekliyor' : null
                const mevcut = o.ogrenciSayisi == null ? 'öğrenci sayısı bilinmiyor' : o.ogrenciSayisi === 0 ? 'henüz öğrencisi yok' : `${o.ogrenciSayisi} öğrenci`
                return (
                  <li key={o.id}>
                    <div>
                      <b>{o.name ?? 'İsimsiz öğretmen'}</b>
                      <span className="pn-alt">{o.email ?? 'e-postası yok'}</span>
                    </div>
                    <span>{mevcut}{o.classCode && <span className="pn-alt">, kod {o.classCode}</span>}</span>
                    {engel ? (
                      <span className="sn-engel"><span className="pn-rozet uyari">{engel}</span><button type="button" className="pn-yazi" onClick={() => nav('/kule/kullanicilar')}>Kullanıcılara git</button></span>
                    ) : (
                      <button type="button" className="pn-btn" aria-label={`${o.name ?? 'Öğretmen'}, sınıfını aç`} onClick={() => nav(`/sinif?ogretmenId=${encodeURIComponent(o.id)}`)}>Sınıfını aç</button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {(liste.data.total ?? 0) > liste.data.users.length && <p className="pn-alt mt-3">{liste.data.total} öğretmenden ilk {liste.data.users.length} tanesi. Diğerleri için ara.</p>}
        </section>
      </Masa>
    </Sayfa>
  )
}
