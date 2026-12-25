import { useId, useState } from 'react'
import { toast } from 'sonner'
import { apiPost } from '../lib/api'
import { useAuth } from '../lib/auth'
import './sinif-kodu.css'

/**
 * SINIF KODU — öğrencinin bir öğretmenin sınıfına katıldığı tek form (Profil ve Ödevler).
 *
 * Katılmak isteğe bağlıdır; sınıfsız öğrenci her ekranı kullanabilir. `profiles.teacher_id`'yi
 * sunucu yazar, öğretmen öğrenci ekleyemez.
 *
 * ⚠️ PROFİL DE TAZELENİR: menüdeki "Ödevler" sekmesi `profile.teacher_id`'ye bakar. Tazelenmezse
 * öğrenci katıldığını görür ama ödevlerine giden yol sayfa yenilenene kadar açılmazdı.
 */
export function SinifKodu({ onKatildi }: { onKatildi?: () => void }) {
  const { refreshProfile } = useAuth()
  const [kod, setKod] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const hataId = useId()

  const katil = async (): Promise<void> => {
    const temiz = kod.trim().toUpperCase()
    if (!temiz || mesgul) return
    setMesgul(true)
    setHata(null)
    try {
      const y = await apiPost('/sinif/katil', { classCode: temiz })
      toast.success(!y.degisti ? 'Zaten bu sınıftasın' : y.ogretmen?.name ? `${y.ogretmen.name} sınıfına katıldın` : 'Sınıfa katıldın')
      setKod('')
      await refreshProfile()
      onKatildi?.()
    } catch (e: any) {
      // Sunucu "kod yanlış" ile "sınıf yok"u bilerek ayırmaz (kodlar tek tek denenmesin); mesajı olduğu gibi yazılır.
      setHata(e?.message ?? 'Sınıfa katılamadın. Biraz sonra yeniden dene.')
    } finally {
      setMesgul(false)
    }
  }

  return (
    <form className="sinif-kodu" onSubmit={(e) => { e.preventDefault(); void katil() }}>
      <div>
        <input value={kod} onChange={(e) => { setKod(e.target.value.toUpperCase()); setHata(null) }} aria-label="Sınıf kodu" placeholder="Sınıf kodu"
          aria-invalid={!!hata} aria-describedby={hata ? hataId : undefined} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button type="submit" className="yazi-dugme" disabled={mesgul || !kod.trim()}>{mesgul ? 'Katılıyor…' : 'Katıl'}</button>
      </div>
      {hata && <p id={hataId} role="alert">{hata}</p>}
    </form>
  )
}
