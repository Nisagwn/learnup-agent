import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { boyOrani, type Buyume } from '../lib/bahceBuyume'

const ARAYUZ = '/bahce-oyun/arayuz/'
const YUZDE = (u: number) => `%${Math.round(u * 100)}`

/** Test sonucunda ünitenin ağacı eski boyundan yeni boyuna uzar. Hareket azaltmada doğrudan son haliyle durur.
    `bagsiz`: ekranın ana düğmesi zaten bahçeye gidiyorsa ikinci bağlantı çizilmez. */
export function BuyumeAni({ b, bagsiz }: { b: Buyume; bagsiz?: boolean }) {
  const [buyudu, setBuyudu] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { const t = setTimeout(() => setBuyudu(true), 900); return () => clearTimeout(t) }, [])
  const tur = b.itemId?.replace(/_seed$|_mature$/, '')
  const u = buyudu ? b.sonra : b.once, boy = tur ? boyOrani(u) : 0
  const atladi = b.tur === 'buyudu' && ((b.once < 0.25 && b.sonra >= 0.25) || (b.once < 0.8 && b.sonra >= 0.8))
  return (
    <section className={'cz-buyume' + (buyudu ? ' oldu' : '')}>
      <div className="sahne" aria-hidden>
        {boy > 0
          ? <img className="agac" src={`${ARAYUZ}agac_${tur}.webp`} alt="" style={{ height: `${22 + boy * 78}%` }} />
          : <img className="agac filiz" src={`${ARAYUZ}filiz.webp`} alt="" style={{ height: buyudu ? '24%' : b.tur === 'tohum' ? '0%' : '19%' }} />}
        {buyudu && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
      </div>
      <div role="status">
        <h2>{b.tur === 'tohum' ? `${b.unite} tohumu açıldı.` : atladi ? `${b.unite} ${b.sonra >= 0.8 ? 'ulu ağaç' : 'fidan'} oldu.` : b.tur === 'buyudu' ? `${b.unite} ağacın büyüdü.` : `${b.unite} ilerledi.`}</h2>
        <p>
          {b.tur === 'tohum' ? 'Bu ünitede ilk doğru cevabını verdin. Tohumunu kulübeden alıp dikebilirsin.'
            : b.tur === 'buyudu' ? `Ustalığın ${YUZDE(b.once)} idi, şimdi ${YUZDE(b.sonra)}.`
              : `Ustalığın ${YUZDE(b.sonra)} oldu. Ağacını dikersen bu emek onda görünür.`}
        </p>
        {!bagsiz && <Link className="yazi-dugme" to="/bahce">{b.tur === 'buyudu' ? 'Bahçende gör' : 'Bahçene git'}</Link>}
      </div>
    </section>
  )
}
