import * as THREE from 'three'
import { yukseklik, type Harita } from './veri'

/*
 * Dokunup yürüme için yol bulma: 0,4 m'lik ızgarada A*, ardından görüş hattıyla
 * gereksiz köşeler atılır. Engeller harita.json'daki şekillerdir (çarpışma
 * katmanıyla aynı kaynak). Izgara bir kez kurulur (~13 bin hücre).
 */

const ADIM = 0.4
const X0 = -23.2
const N = 117
const PAY = 0.32 + 0.06
const OMUZ = ADIM / 2

interface Kenar { ax: number; az: number; nx: number; nz: number }

export interface Izgara {
  blok: Uint8Array
  /** Yalnız haritadaki engeller (dikilenler hariç) — yerleştirme kontrolü bunu kullanır. */
  taban: Uint8Array
  har: Harita
}

function cokgenKenarlari(n: [number, number][]): Kenar[] {
  let cx = 0, cz = 0
  for (const p of n) { cx += p[0]; cz += p[1] }
  cx /= n.length; cz /= n.length
  return n.map((a, i) => {
    const b = n[(i + 1) % n.length]
    let nx = b[1] - a[1], nz = -(b[0] - a[0])
    const L = Math.hypot(nx, nz) || 1
    nx /= L; nz /= L
    if ((a[0] - cx) * nx + (a[1] - cz) * nz < 0) { nx = -nx; nz = -nz }
    return { ax: a[0], az: a[1], nx, nz }
  })
}

export function izgaraKur(har: Harita): Izgara {
  const kenarlar = har.engel.cokgen.map((c) => cokgenKenarlari(c.n))
  const engelMi = (x: number, z: number) => {
    if (Math.hypot(x, z) > har.sinir_r - 0.1) return true
    for (const c of har.engel.daire) { const r = c.r + PAY; if ((x - c.p[0]) ** 2 + (z - c.p[1]) ** 2 < r * r) return true }
    for (const k of kenarlar) { let en = -1e9; for (const e of k) { const t = (x - e.ax) * e.nx + (z - e.az) * e.nz; if (t > en) en = t } if (en < PAY) return true }
    for (const { n: sg } of har.engel.cit) {
      for (let i = 0; i < sg.length; i++) {
        const a = sg[i], b = sg[(i + 1) % sg.length]
        const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1
        const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / L2))
        if (Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t) < PAY + 0.1) return true
      }
    }
    return false
  }
  const blok = new Uint8Array(N * N)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) blok[j * N + i] = engelMi(X0 + i * ADIM, X0 + j * ADIM) ? 1 : 0
  return { blok, taban: blok.slice(), har }
}

const hucre = (x: number, z: number): [number, number] => [Math.round((x - X0) / ADIM), Math.round((z - X0) / ADIM)]

function serbest(iz: Izgara, i: number, j: number) {
  return i >= 0 && j >= 0 && i < N && j < N && !iz.blok[j * N + i]
}

function enYakinSerbest(iz: Izgara, i: number, j: number, ri?: number, rj?: number): [number, number] | null {
  if (serbest(iz, i, j)) return [i, j]
  for (let r = 1; r < 14; r++) {
    let en: [number, number] | null = null, ed = 1e9
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !serbest(iz, i + di, j + dj)) continue
      const d = ri === undefined || rj === undefined ? 0 : Math.hypot(i + di - ri, j + dj - rj)
      if (d < ed) { ed = d; en = [i + di, j + dj] }
    }
    if (en) return en
  }
  return null
}

/** Düz çizgi boş mu? Karakterin iki omzu da sorulur: yalnız ortası sorulunca çite sürtünüp yana kayıyordu. */
function gorus(iz: Izgara, ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (ADIM * 0.5))
  const ox = (-(bz - az) / (d || 1)) * OMUZ, oz = ((bx - ax) / (d || 1)) * OMUZ
  for (let k = 1; k < n; k++) {
    const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n
    for (const y of [-1, 0, 1]) if (!serbest(iz, ...hucre(x + ox * y, z + oz * y))) return false
  }
  return true
}

/** A* + görüş hattı sadeleştirme. Hedefe ulaşılamıyorsa (kilitli çitin içi) ulaşılabilen en yakın noktaya gider. */
export function yolBul(iz: Izgara, sx: number, sz: number, tx: number, tz: number): [number, number][] | null {
  const bas = hucre(sx, sz), hed = hucre(tx, tz)
  const s = enYakinSerbest(iz, bas[0], bas[1])
  const g = enYakinSerbest(iz, hed[0], hed[1], bas[0], bas[1])
  if (!s || !g) return null
  const si = s[1] * N + s[0]
  let gi = g[1] * N + g[0], enYakin = si
  const G = new Float32Array(N * N).fill(1e9), P = new Int32Array(N * N).fill(-1), kapali = new Uint8Array(N * N)
  const yigin: [number, number][] = []
  const it = (f: number, i: number) => {
    yigin.push([f, i])
    let k = yigin.length - 1
    while (k > 0) { const u = (k - 1) >> 1; if (yigin[u][0] <= yigin[k][0]) break; [yigin[u], yigin[k]] = [yigin[k], yigin[u]]; k = u }
  }
  const al = () => {
    const ust = yigin[0], son = yigin.pop()!
    if (yigin.length) {
      yigin[0] = son
      let k = 0
      for (;;) {
        const l = 2 * k + 1, r = l + 1
        let m = k
        if (l < yigin.length && yigin[l][0] < yigin[m][0]) m = l
        if (r < yigin.length && yigin[r][0] < yigin[m][0]) m = r
        if (m === k) break
        ;[yigin[m], yigin[k]] = [yigin[k], yigin[m]]
        k = m
      }
    }
    return ust
  }
  const h = (i: number) => Math.hypot((i % N) - g[0], ((i / N) | 0) - g[1])
  G[si] = 0
  it(h(si), si)
  let say = 0
  while (yigin.length && say++ < 40000) {
    const [, c] = al()
    if (c === gi) break
    if (kapali[c]) continue
    kapali[c] = 1
    if (h(c) < h(enYakin)) enYakin = c
    const cx = c % N, cy = (c / N) | 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue
      const nx = cx + dx, ny = cy + dy
      if (!serbest(iz, nx, ny)) continue
      if (dx && dy && (!serbest(iz, cx + dx, cy) || !serbest(iz, cx, cy + dy))) continue
      const ni = ny * N + nx, ng = G[c] + (dx && dy ? 1.4142 : 1)
      if (ng < G[ni]) { G[ni] = ng; P[ni] = c; it(ng + h(ni), ni) }
    }
  }
  const ulasti = P[gi] >= 0 || gi === si
  if (!ulasti) gi = enYakin
  const ham: [number, number][] = []
  for (let c = gi; c !== -1; c = P[c]) ham.push([X0 + (c % N) * ADIM, X0 + ((c / N) | 0) * ADIM])
  ham.reverse()
  const [hi, hj] = hucre(tx, tz)
  if (ulasti) ham[ham.length - 1] = serbest(iz, hi, hj) ? [tx, tz] : [X0 + g[0] * ADIM, X0 + g[1] * ADIM]
  const yol: [number, number][] = []
  let ax = sx, az = sz, k = 0
  while (k < ham.length) {
    let en = k
    for (let m = ham.length - 1; m > k; m--) if (gorus(iz, ax, az, ham[m][0], ham[m][1])) { en = m; break }
    yol.push(ham[en])
    ax = ham[en][0]; az = ham[en][1]
    k = en + 1
  }
  return yol
}

/** Ekrandaki noktadan zemine ışın (yükseklik haritasında adım + ikiye bölme). */
export function zemineIsin(har: Harita, kamera: THREE.Camera, ndc: THREE.Vector2): { x: number; z: number } | null {
  const r = new THREE.Raycaster()
  r.setFromCamera(ndc, kamera)
  const o = r.ray.origin, d = r.ray.direction
  let on: number | null = null
  for (let t = 0; t < 220; t += 0.3) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t
    if (y <= yukseklik(har.yukseklik, x, z)) {
      let b = t
      if (on !== null) {
        let a = on
        for (let k = 0; k < 8; k++) {
          const m = (a + b) / 2
          if (o.y + d.y * m <= yukseklik(har.yukseklik, o.x + d.x * m, o.z + d.z * m)) b = m
          else a = m
        }
      }
      return { x: o.x + d.x * b, z: o.z + d.z * b }
    }
    on = t
  }
  return null
}

/** Dokunulan noktaya göre hedef: ağaca/yere dokunulduysa önüne yürü. */
export function hedefCoz(har: Harita, p: { x: number; z: number }, oyuncu: { x: number; z: number }): { x: number; z: number } {
  let ag: Harita['agac'][number] | null = null, ed = 1.8
  for (const a of har.agac) { const d = Math.hypot(a.p[0] - p.x, a.p[1] - p.z); if (d < ed) { ed = d; ag = a } }
  const onu = (cx: number, cz: number, r: number) => {
    const dx = oyuncu.x - cx, dz = oyuncu.z - cz, L = Math.hypot(dx, dz) || 1
    return { x: cx + (dx / L) * r, z: cz + (dz / L) * r }
  }
  if (ag) return onu(ag.p[0], ag.p[1], 1.3)
  const R = { kulube: 2.4, kuyu: 1.4, kameriye: 2.4, gol: 2.6, geyik: 1.2 } as const
  for (const y of har.yer) if (Math.hypot(y.p[0] - p.x, y.p[1] - p.z) < Math.min(2.4, y.r)) return onu(y.p[0], y.p[1], R[y.id])
  return p
}

/** Noktada haritadan gelen bir engel var mı (dikilenler hariç)? */
export function tabanSerbest(iz: Izgara, x: number, z: number): boolean {
  const [i, j] = hucre(x, z)
  return i >= 0 && j >= 0 && i < N && j < N && !iz.taban[j * N + i]
}

/** Yürüme ızgarasını tabandan yeniden kurar ve dikilenleri engel olarak işler. */
export function dikilenleriIsle(iz: Izgara, liste: { x: number; z: number; r: number }[]) {
  iz.blok.set(iz.taban)
  for (const d of liste) engelEkle(iz, d.x, d.z, d.r)
}

/** Yeni dikilen/yerleştirilen nesneyi ızgaraya engel olarak işler (yol bulma etrafından dolaşır). */
export function engelEkle(iz: Izgara, x: number, z: number, r: number) {
  const m = r + PAY
  const [ci, cj] = hucre(x, z), k = Math.ceil(m / ADIM) + 1
  for (let j = Math.max(0, cj - k); j <= Math.min(N - 1, cj + k); j++) for (let i = Math.max(0, ci - k); i <= Math.min(N - 1, ci + k); i++) {
    const cx = X0 + i * ADIM, cz = X0 + j * ADIM
    if ((cx - x) ** 2 + (cz - z) ** 2 < m * m) iz.blok[j * N + i] = 1
  }
}

const IZGARALAR = new WeakMap<Harita, Izgara>()
/** Haritanın paylaşılan ızgarası (yürüyüş ve yerleştirme aynı ızgarayı kullanır). */
export function izgaraAl(har: Harita): Izgara {
  let iz = IZGARALAR.get(har)
  if (!iz) { iz = izgaraKur(har); IZGARALAR.set(har, iz) }
  return iz
}
