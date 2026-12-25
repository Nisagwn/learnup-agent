import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase.js'
import { useBahce } from '../components/bahce-oyun/durum'
import { ODEV_ONEKI } from './odevCevap'

interface AuthValue {
  session: Session | null
  user: User | null
  profile: any | null
  loading: boolean
  /**
   * Profil SATIRI hâlâ geliyor mu?
   *
   * `loading` yalnız OTURUMU kapsar; profil ikinci bir effect'te çekilir ve o pencerede
   * `profile` null'dır. Rol kapısı bunu bilmezse her sert yenilemede "yetkiniz yok" diye
   * yanıp söner — çünkü null profilin rolü "student" görünür. Kapı bu bayrak true iken
   * BEKLER, yönlendirmez.
   */
  profilYukleniyor: boolean
  signIn: (email: string, password: string) => Promise<{ error: unknown }>
  /**
   * Kayıt. `ek` alanları auth.users.raw_user_meta_data'ya yazılır ve
   * `handle_new_user()` trigger'ı oradan `profiles` satırını kurar:
   *   role → student|teacher (0024 beyaz listesi; 'admin' bu kapıdan GEÇEMEZ)
   *   grade, student_class → profil alanları
   *   role='teacher' ise 6 haneli ÇAKIŞMASIZ class_code üretilir + is_approved=true
   *     (açık öğretmen kaydı, 2026-07-24: yönetici onayı YOK — gerekçe migration 0024)
   * `class_code` (öğrencinin katılmak istediği sınıf) yalnız TAŞINIR; katılım
   * ilk girişte /sinif/katil ucundan yapılır — yetki kontrolü orada.
   */
  signUp: (
    email: string,
    password: string,
    name: string,
    ek?: Record<string, string>,
  ) => Promise<{ error: unknown; data?: { session: Session | null } }>
  /** Şifre sıfırlama bağlantısı yollar; bağlantı /sifre ekranını açar. */
  sifreBaglantisi: (email: string) => Promise<{ error: unknown }>
  sifreDegistir: (sifre: string) => Promise<{ error: unknown }>
  /** Oturum sıfırlama bağlantısından açıldı: yeni şifre belirlenene kadar true. */
  sifreYenileniyor: boolean
  signOut: () => Promise<unknown>
  /** Profil satırını yeniden çek (avatar değişimi gibi kendi-satır güncellemelerinden sonra). */
  refreshProfile: () => Promise<void>
}

const AuthCtx = createContext<AuthValue | null>(null)

/**
 * ÇIKIŞTA KULLANICIYA ÖZEL YEREL VERİYİ SİL.
 *
 * ⚠️ Bu anahtarların hiçbiri kullanıcı başına isimlendirilmemişti ve çıkışta da
 * silinmiyordu. Ortak bir bilgisayarda (okul laboratuvarı, demo cihazı) A öğrencisi çıkıp
 * B girdiğinde B şunları görüyordu: A'nın "Yarım kalan teste devam — 5/10" kartı (tıklayınca
 * A'nın setine gidiyor), A'nın günlük hedefi kendi hedefi sanılıyor, A'nın odak dakikaları
 * B'nin "Çalışma Süresi" KPI'sında, ve ilk giriş turu B'ye hiç açılmıyordu (A "tamam"
 * demişti). Aynı sorun yöneticinin test hesapları arasında geçişinde de çıkıyordu.
 *
 * TERCİH/CİHAZ ayarları KORUNUR: tema ve ses o cihazın tercihidir, kullanıcının verisi
 * değil — çıkışta sıfırlamak kullanıcıyı şaşırtırdı.
 */
const KULLANICI_ANAHTARLARI = ['learnup.devam', 'learnup.hedef', 'learnup.tur', 'learnup.hedefTarih']
const KULLANICI_ONEKLERI = ['learnup.odak.', ODEV_ONEKI]

export function kullaniciVerisiniTemizle(): void {
  try {
    for (const k of KULLANICI_ANAHTARLARI) localStorage.removeItem(k)
    // Odak sayaçları gün anahtarlı (learnup.odak.sn.<gün>) → önekten tara.
    for (const k of Object.keys(localStorage)) {
      if (KULLANICI_ONEKLERI.some((p) => k.startsWith(p))) localStorage.removeItem(k)
    }
  } catch { /* yut — kota/gizli kip; çıkış bu yüzden engellenmemeli */ }
}

/** Uygulama genelinde oturum + profil. Supabase onAuthStateChange'e abone olur. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<any | null>(null)
  const [loading, setLoading] = useState(true)
  const [sifreYenileniyor, setSifreYenileniyor] = useState(false)
  // Başlangıçta TRUE: ilk kare henüz profili bilmiyor. "Bilmiyorum"u "yetkisiz" saymak yasak.
  const [profilYukleniyor, setProfilYukleniyor] = useState(true)

  useEffect(() => {
    let iptal = false
    supabase.auth.getSession().then(({ data }: any) => {
      if (iptal) return
      setSession(data.session ?? null)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evt: unknown, s: Session | null) => {
      if (evt === 'PASSWORD_RECOVERY') setSifreYenileniyor(true)
      setSession(s ?? null)
    })
    return () => {
      iptal = true
      sub.subscription.unsubscribe()
    }
  }, [])

  // Oturum varsa profil satırını çek (isim, rol, gamification, rozetler için).
  useEffect(() => {
    const uid = session?.user?.id
    useBahce.getState().hesapDegisti(uid ?? null)
    // Oturum yok → çekilecek profil de yok. Bekleme biter (aksi hâlde çıkışta sonsuz iskelet).
    if (!uid) { setProfile(null); setProfilYukleniyor(false); return }
    let iptal = false
    setProfilYukleniyor(true)
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
      .then(({ data }: any) => {
        if (iptal) return
        setProfile(data ?? null)
        useBahce.getState().profilGeldi(data ?? null)
        // Hata hâlinde de biter: profil çekilemediyse kapı "yetki yok" göstermeli,
        // sonsuza kadar iskelet DEĞİL.
        setProfilYukleniyor(false)
      })
    return () => { iptal = true }
  }, [session?.user?.id])

  const refreshProfile = useCallback(async () => {
    const uid = session?.user?.id
    if (!uid) return
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    setProfile(data ?? null)
  }, [session?.user?.id])

  const value: AuthValue = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profilYukleniyor,
      signIn: (email: string, password: string) =>
        supabase.auth.signInWithPassword({ email, password }),
      signUp: (email: string, password: string, name: string, ek?: Record<string, string>) =>
        supabase.auth.signUp({ email, password, options: { data: { name, ...(ek ?? {}) } } }),
      sifreBaglantisi: (email: string) => supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/sifre` }),
      sifreDegistir: async (sifre: string) => {
        const r = await supabase.auth.updateUser({ password: sifre })
        if (!r.error) setSifreYenileniyor(false)
        return r
      },
      sifreYenileniyor,
      signOut: async () => { kullaniciVerisiniTemizle(); return supabase.auth.signOut() },
      refreshProfile,
    }),
    [session, profile, loading, profilYukleniyor, sifreYenileniyor, refreshProfile],
  )
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

/** Günlük soru hedefi. TEK kaynak hesaptır; öğrenci hiç seçmediyse 10. */
export function gunlukHedef(profile: any): number {
  const n = Number(profile?.daily_goal)
  return n >= 1 ? n : 10
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth AuthProvider içinde kullanılmalı')
  return ctx
}
