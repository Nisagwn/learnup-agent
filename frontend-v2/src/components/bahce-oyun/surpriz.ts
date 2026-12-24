import type { Dikili, Harita } from './veri'
import { icinde } from './veri'

/*
 * GÜNÜN SÜRPRİZİ — ne olduğuna sunucu karar verir (GET /garden/oyun → surpriz). Burada yalnız
 * nerede duracağı ve nasıl anlatılacağı var. Görev değildir: listesi, sayacı, cezası yoktur.
 */
export type SurprizTuru = 'yagmur' | 'tilki' | 'tohum' | 'mantar' | 'kelebek'
export interface Surpriz { tur: SurprizTuru; sayi: number; alinabilir: boolean }

/** `haber`: üstteki tek satır · `baslik/alt/dugme`: yanına gidince çıkan etiket. */
export const SURPRIZ_METIN: Record<SurprizTuru, { haber: string; baslik?: string; alt?: string; sonra?: string; dugme?: string }> = {
  yagmur: { haber: 'Yağmur ağaçlarını suluyor' },
  kelebek: { haber: 'Kelebekler gelmiş' },
  tilki: { haber: 'Bir tilki uğramış', baslik: 'Tilki', alt: 'Senden kaçmıyor. Yanında bir şey getirmiş gibi.', sonra: 'Bugün bahçende dolaşıyor. Yarın yoluna devam eder.', dugme: 'Selam ver' },
  tohum: { haber: 'Bir şey parlıyor', baslik: 'Kayıp tohum kesesi', alt: 'Rüzgâr bırakmış olmalı. İçinde bir ağaç tohumu var.', dugme: 'Keseyi al' },
  mantar: { haber: 'Yeni bir mantar çıkmış', baslik: 'Yeni çıkmış mantar', alt: 'Toplarsan çantana girer, bahçende istediğin yere koyarsın.', dugme: 'Topla' },
}

/** Sürprizin şu anki yeri (tilki yürür); kart ve "yanına git" buradan okur. */
export const surprizKonum = { x: 0, z: 0, var: false }

/**
 * Sürprizin yeri: `sayi`ya göre hep aynı nokta, girişe yakın, adacıkların dışında ve boş.
 * `serbest` yürünebilirliği söyler (yol.ts → tabanSerbest).
 */
export function surprizYeri(har: Harita, sayi: number, dikili: Dikili[], serbest: (x: number, z: number) => boolean): [number, number] {
  const [bx, bz] = har.baslangic
  for (let i = 0; i < 160; i++) {
    const a = (sayi * 0.618 + i * 0.382) * Math.PI * 2, r = 3.5 + ((sayi * 7 + i * 3) % 23) * 0.32
    const x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r
    if (Math.hypot(x, z) > har.sinir_r - 2.5 || har.adacik.some((k) => icinde(x, z, k.sinir))) continue
    if (![[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([dx, dz]) => serbest(x + dx, z + dz))) continue
    if (har.yer.some((y) => Math.hypot(y.p[0] - x, y.p[1] - z) < y.r + 0.6)) continue
    if (dikili.some((d) => Math.hypot(d.x - x, d.z - z) < 1.6)) continue
    return [x, z]
  }
  return [bx, bz - 2]
}
