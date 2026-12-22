import type { CSSProperties } from 'react'
import { itemAdi } from '../../lib/katalog'
import { KARAKTERLER, TUR_AYAR, VARLIK, type Agac, type Dikili, type KarakterId } from './veri'

/*
 * ARAYÜZ GÖRSELLERİ — hepsi oyunun kendi modellerinden Blender'da render edildi
 * (prototipler/bahce-3d/araclar/arayuz). Yeni tür eklenince kesesi ve portresi de render edilir.
 */
export const gorsel = (ad: string) => `${VARLIK}arayuz/${ad}.webp`

/** Katalog adı; eski bahçeden gelen yetişkin ağaç oyunda süs ağacıdır. */
export const urunAdi = (id: string) => itemAdi(id).replace('(yetişkin)', '(süs ağacı)')

export const ISIM_AGAC = /_seed$|_mature$/

/** Raftaki ürün: tohumsa kesesi, süsse kendisi; boy raftaki göreli yüksekliktir (0–1). */
export function urunGorsel(itemId: string): { src: string; boy: number } | null {
  if (itemId.endsWith('_mature')) return { src: turGorseli(itemId), boy: 0.95 } // süs ağacı
  if (ISIM_AGAC.test(itemId)) return { src: gorsel('kese_' + itemId.replace(ISIM_AGAC, '')), boy: 1 }
  const m = /^decor_mushroom_(red|chanterelle|beige)(?:_(sm|md|lg))?$/.exec(itemId)
  if (!m) return null
  const boy = ({ sm: 0.36, md: 0.54, lg: 0.76 } as const)[(m[2] ?? 'md') as 'sm' | 'md' | 'lg']
  // horoz mantarı yassıdır: boyu değil eni belirler, o yüzden daha alçak durur
  return { src: gorsel({ red: 'mantar_kirmizi', chanterelle: 'mantar_horoz', beige: 'mantar_bej' }[m[1]]!), boy: m[1] === 'chanterelle' ? boy * 0.72 : boy }
}

export const turGorseli = (itemId: string) => gorsel('agac_' + itemId.replace(ISIM_AGAC, ''))
export const kisiGorseli = (id: KarakterId) => gorsel('kisi_' + id)

/** Örnek sahnedeki ağaçların türü (Blender adları → katalog türü). */
const ORNEK_TUR: [RegExp, string][] = [
  [/akcaagac/, 'akca_agac'], [/mavicam/, 'mavi_cam'], [/isik/, 'isik_agaci'], [/yesil[23]/, 'dev_agac'], [/yesil4/, 'burgu'], [/Susamis/, 'akca_agac'],
]
export function agacTuru(a: Agac, dikili: Dikili[]): string {
  const d = dikili.find((x) => x.agac === a)
  if (d) return d.itemId.replace(ISIM_AGAC, '')
  return ORNEK_TUR.find(([r]) => r.test(a.obj))?.[1] ?? 'sogut'
}

/** Kulübe açılınca raflar boş görünmesin: oyun hazır olunca görseller sırayla önceden iner. */
export function gorselleriHazirla() {
  const adlar = ['duvar', 'raf', 'tabela', 'tahta_yesil', 'tahta_ham', 'sandik', 'kova_dolu', 'mantar_kirmizi', 'mantar_horoz', 'mantar_bej',
    ...Object.keys(TUR_AYAR).flatMap((t) => ['kese_' + t, 'agac_' + t]), ...KARAKTERLER.map((k) => 'kisi_' + k.id)]
  for (const a of adlar) { const r = new Image(); r.decoding = 'async'; r.src = gorsel(a) }
}

/** CSS'in kullandığı dokular (yol BASE_URL'e göre değişebildiği için değişkenle verilir). */
export const DOKU = Object.fromEntries(
  ['duvar', 'raf', 'kutuk', 'cerceve', 'tahta_yesil', 'tahta_ham', 'tabela', 'ip'].map((a) => ['--g-' + a, `url("${gorsel(a)}")`]),
) as CSSProperties
