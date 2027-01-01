/*
 * TANECİK KUYRUĞU — sahnenin her yerinden ve arayüzden çağrılır; çizen Tanecikler.tsx'tir.
 * Burada three yoktur: arayüz bu dosyayı alınca 3B motoru peşinden gelmesin.
 */
export type TanecikTuru = 'toz' | 'duman' | 'isilti' | 'damla' | 'sarmal'

export interface Savurma {
  tur: TanecikTuru
  x: number
  y: number
  z: number
  adet: number
  /** Çıktıkları alanın yarıçapı; sarmalda çevresinde döndükleri halkanın yarıçapı (m). */
  yaricap: number
  renkler: string[]
  /** Tek tanenin görünen boyu (m) ve ömrü (sn). */
  boy: number
  omur: number
  /** Dışa ve yukarı ilk hız (m/sn). Sarmalda `yukari` çıkılacak yüksekliktir (m). */
  disari?: number
  yukari?: number
  /** Hepsine eklenen hız (m/sn): kovadan ağaca akan su, rüzgâr. */
  hiz?: [number, number, number]
  /** Aşağı ivme (m/sn²). */
  agirlik?: number
  /** Kaç saniye sonra başlasın; `yayil` verilirse taneler bu süreye dağılır. */
  gec?: number
  yayil?: number
}
/** Yerde açılıp sönen ışık halkası. */
export interface Dalga { x: number; z: number; yaricap: number; renk: string; sure: number; gec?: number }

/** Kulübenin baca ağzı; sahne kurulurken modelden okunur. */
export const baca = { x: 0, y: 0, z: 0, var: false }

export const savurmalar: Savurma[] = []
export const dalgalar: Dalga[] = []
export const savur = (s: Savurma) => { savurmalar.push(s) }
export const dalgaAc = (d: Dalga) => { dalgalar.push(d) }
