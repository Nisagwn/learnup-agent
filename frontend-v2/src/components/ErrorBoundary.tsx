import { Component, type ReactNode } from 'react'
import '../screens/kapi.css'

/**
 * Rota içeriğini saran hata sınırı — bir ekran çökerse kabuk (nav + tema) ayakta kalır,
 * kullanıcı gemiden atlamak zorunda kalmaz. Tailwind sınıfları tema-duyarlı.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; sifirlaAnahtari?: string },
  { error: Error | null }
> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  /**
   * ROTA DEĞİŞİNCE SIFIRLA.
   *
   * ⚠️ `error` hiçbir zaman temizlenmiyordu ve bu sınır Shell içinde <Outlet/>'i saran TEK
   * kalıcı örnek — rota değişse de remount olmuyor. Bir ekran çöktüğünde kullanıcı nav'dan
   * başka bir sayfaya tıklıyor, URL ve başlık değişiyor, ama ekranda hâlâ "Bir şeyler ters
   * gitti" duruyordu: nav çalışıyor görünüyor, hiçbir sayfa açılmıyordu. Tek kurtuluş tam
   * sayfa yenilemeydi. Yani "bir ekranın çökmesi diğerlerini korusun" diye yazılmış yapı,
   * tam tersini yapıyordu.
   */
  componentDidUpdate(oncekiProps: { sifirlaAnahtari?: string }) {
    if (this.state.error && oncekiProps.sifirlaAnahtari !== this.props.sifirlaAnahtari) {
      this.setState({ error: null })
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="kp kp-yok">
        <img src="/dunya/koc/ranger-dusun.webp?v=1" alt="" />
        <div className="min-w-0">
          <h1>Bir şey ters gitti.</h1>
          <p>Bu ekran açılırken hata oluştu. Yenilemek çoğu zaman yeter.</p>
          <button type="button" className="dugme" onClick={() => window.location.reload()}>Sayfayı yenile</button>
          {/* Soru ekranında menü yoktur; yenilemek işe yaramazsa çıkış burası. */}
          <p><a href="/" className="yazi-dugme">Ana sayfaya dön</a></p>
          {import.meta.env.DEV && (
            <pre className="mt-5 max-h-40 max-w-md overflow-auto rounded-lg bg-slate-900/90 p-3 text-left font-mono text-[13px] text-rose-300">
              {String(this.state.error?.stack ?? this.state.error)}
            </pre>
          )}
        </div>
      </div>
    )
  }
}
