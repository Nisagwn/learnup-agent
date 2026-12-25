import type { ReactNode } from 'react'

/** Boş, hata ve bekleyiş hâlinin tek görünümü. Bekleyişte yazı ancak uzarsa belirir. */
export function Durum({ baslik, soz, eylem, yap, bekle, children }: {
  baslik: string; soz?: string; eylem?: string; yap?: () => void; bekle?: boolean; children?: ReactNode
}) {
  if (bekle) return <div className="durum" role="status"><p className="durum-bekle">{baslik}</p></div>
  return (
    <div className="durum" role={eylem === 'Yeniden dene' ? 'alert' : undefined}>
      <h1 className="b1">{baslik}</h1>
      {soz && <p>{soz}</p>}
      {eylem && <button type="button" className="dugme" onClick={yap}>{eylem}</button>}
      {children}
    </div>
  )
}
