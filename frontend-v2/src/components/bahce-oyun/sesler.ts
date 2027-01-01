import { sesAcikMi, sesToggle } from '../../lib/ses'
import type { Mevsim } from './mevsim'
import { varlik } from './veri'

/*
 * OYUN SESLERİ (WebAudio, kütüphane yok).
 * · Doğa: kuşlar, cırcır böcekleri, yapraktaki rüzgâr ve baykuş kayıt; su ve yağmur tarayıcıda üretilir.
 *   Mevsim hangisinin duyulacağını, esinti rüzgârın gücünü belirler.
 * · Müzik: kalimba. Kayıt değil; kısa cümleler her seferinde yeniden kurulur, aralarda susar.
 * · Efektler: iki dosyada (efekt ve canli; .m4a + .json).
 * Açma/kapama uygulamanın ses ayarıyla ortaktır (lib/ses); seviyeler oyuna özeldir.
 * AudioContext yalnız kullanıcı dokununca kurulur (tarayıcı kuralı).
 */

export interface SesAyari { muzik: number; doga: number; efekt: number }
export type Efekt = 'tahta' | 'kese' | 'toprak' | 'koy' | 'kapi' | 'kilit' | 'olmaz' | 'deklansor'

const KAYIT = 'bahce_ses'
const VARSAYILAN: SesAyari = { muzik: 0.45, doga: 0.6, efekt: 0.7 }
const PAY = 0.25 // döngü dosyalarının iki ucundaki sarma payı (ses.py ile aynı)

export function sesAyari(): SesAyari {
  try {
    const k = JSON.parse(localStorage.getItem(KAYIT) ?? 'null') as Partial<SesAyari> | null
    const s = (v: unknown, y: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : y)
    return { muzik: s(k?.muzik, VARSAYILAN.muzik), doga: s(k?.doga, VARSAYILAN.doga), efekt: s(k?.efekt, VARSAYILAN.efekt) }
  } catch { return { ...VARSAYILAN } }
}

interface Motor {
  c: AudioContext
  ana: GainNode
  muzik: GainNode
  doga: GainNode
  ice: BiquadFilterNode
  efekt: GainNode
  kus: GainNode
  cirlak: GainNode
  ruzgar: GainNode
  esinti: GainNode
  karatavuk: GainNode | null
  su: GainNode
  yagmur: GainNode
  parca: Record<string, { b: AudioBuffer; bas: number; sure: number }>
  baykus: number
  zaman: number
  sonraki: number
}
let m: Motor | null = null
let ayar = sesAyari()
let gece = 0
let icerde = false
let yagmurVar = false
let mevsim: Mevsim = 'yaz'
let esintiGucu = 0.3

const yumusak = (p: AudioParam, v: number, t = 0.6) => { if (m) p.setTargetAtTime(v, m.c.currentTime, t) }

function gurultu(c: AudioContext, sn: number): AudioBuffer {
  const b = c.createBuffer(1, c.sampleRate * sn, c.sampleRate), d = b.getChannelData(0)
  let son = 0
  for (let i = 0; i < d.length; i++) { son = 0.985 * son + 0.12 * (Math.random() * 2 - 1); d[i] = son }
  // uçları birleştir: döngü dikişi duyulmasın
  const n = Math.floor(c.sampleRate * 0.5)
  for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k) }
  return b
}

function dongu(c: AudioContext, b: AudioBuffer, hedef: AudioNode, bas = 0, son = b.duration) {
  const s = c.createBufferSource()
  s.buffer = b; s.loop = true; s.loopStart = bas; s.loopEnd = son
  s.connect(hedef)
  s.start(0, bas + Math.random() * (son - bas))
}

const indir = (c: AudioContext, ad: string) => fetch(varlik('ses/' + ad)).then((r) => { if (!r.ok) throw new Error(ad); return r.arrayBuffer() }).then((a) => c.decodeAudioData(a))

/** İlk dokunuşta çağrılır; ses kapalıysa hiçbir şey indirilmez. */
export function sesBaslat() {
  if (!sesAcikMi()) return
  if (m) { if (m.c.state === 'suspended' && !document.hidden) void m.c.resume(); return }
  let c: AudioContext
  try { c = new AudioContext() } catch { return }
  const g = (v: number, hedef: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(hedef); return n }
  const sinir = c.createDynamicsCompressor() // üst üste binen sesler patlamasın
  sinir.threshold.value = -12; sinir.ratio.value = 6
  sinir.connect(c.destination)
  const ana = g(1, sinir)
  // kulübenin içindeyken dışarısı boğuk duyulur
  const ice = c.createBiquadFilter()
  ice.type = 'lowpass'; ice.frequency.value = icerde ? 520 : 18000
  ice.connect(ana)
  const doga = g(ayar.doga, ice)
  m = {
    c, ana, ice, doga, muzik: g(ayar.muzik * 0.5, ana), efekt: g(ayar.efekt, ana),
    kus: g(0, doga), cirlak: g(0, doga), ruzgar: g(0.03, doga), esinti: g(0, doga), karatavuk: null, su: g(0, doga), yagmur: g(0, doga),
    parca: {}, baykus: c.currentTime + 8, zaman: 0, sonraki: c.currentTime + 2.5,
  }
  const mm = m
  // yankı: kısa, açık hava
  const yanki = c.createConvolver(), ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate)
  for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3) * 0.35 }
  yanki.buffer = ir
  const islak = c.createGain(); islak.gain.value = 0.35
  mm.muzik.connect(yanki).connect(islak).connect(ana)
  // rüzgâr: kahverengi gürültü, yavaş dalgalanan süzgeç · su: aynı gürültünün parlak bandı
  const gr = gurultu(c, 9)
  const rz = c.createBiquadFilter(); rz.type = 'lowpass'; rz.frequency.value = 420; rz.connect(mm.ruzgar); dongu(c, gr, rz)
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 210; lfo.connect(lg).connect(rz.frequency); lfo.start()
  const sb = c.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 1500; sb.Q.value = 0.6; sb.connect(mm.su); dongu(c, gr, sb)
  const l2 = c.createOscillator(), l2g = c.createGain(); l2.type = 'triangle'; l2.frequency.value = 2.3; l2g.gain.value = 420; l2.connect(l2g).connect(sb.frequency); l2.start()

  const yb = c.createBiquadFilter(); yb.type = 'highpass'; yb.frequency.value = 900; yb.connect(mm.yagmur); dongu(c, gr, yb)

  void indir(c, 'kuslar.m4a').then((b) => dongu(c, b, mm.kus, PAY, PAY + 45)).catch(() => {})
  void indir(c, 'cirlak.m4a').then((b) => dongu(c, b, mm.cirlak, PAY, PAY + 20)).catch(() => {})
  void indir(c, 'ruzgar.m4a').then((b) => dongu(c, b, mm.esinti, PAY, PAY + 24)).catch(() => {})
  for (const ad of ['efekt', 'canli']) void Promise.all([indir(c, ad + '.m4a'), fetch(varlik(`ses/${ad}.json`)).then((r) => r.json() as Promise<Record<string, [number, number]>>)])
    .then(([b, h]) => { for (const [k, [bas, sure]] of Object.entries(h)) mm.parca[k] = { b, bas, sure } }).catch(() => {})
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).bahceSes = mm
  sesMevsim(mevsim)
  sesRuzgar(esintiGucu)
  mm.zaman = window.setInterval(() => { muzikKur(); baykusOt() }, 700)
}

/** Sayfadan çıkınca her şey durur. */
export function sesBitir() {
  if (!m) return
  clearInterval(m.zaman)
  void m.c.close()
  m = null
  icerde = false
}

/** Sekme arkaya geçince susar. */
export function sesDuraklat(dur: boolean) {
  if (!m) return
  if (dur) void m.c.suspend(); else if (sesAcikMi()) void m.c.resume()
}

export function sesAcKapa(): boolean {
  const acik = sesToggle()
  if (acik) sesBaslat()
  sesDuraklat(!acik)
  return acik
}

export function sesAyarla(yeni: SesAyari) {
  ayar = yeni
  try { localStorage.setItem(KAYIT, JSON.stringify(yeni)) } catch { /* gizli sekme: hatırlanmaz */ }
  if (!m) return
  yumusak(m.muzik.gain, yeni.muzik * 0.5, 0.05)
  yumusak(m.doga.gain, yeni.doga, 0.05)
  yumusak(m.efekt.gain, yeni.efekt, 0.05)
}

/* ---------------- sahneden gelen durum ---------------- */
export function sesGece(k: number) {
  gece = k
  if (!m) return
  const kisik = yagmurVar ? 0.2 : 1 // yağmurda kuşlar da böcekler de susar
  const gunduz = Math.max(0, 1 - k * 1.6) * kisik
  yumusak(m.kus.gain, { ilkbahar: 1.1, yaz: 1.9, sonbahar: 1.1, kis: 0.4 }[mevsim] * gunduz, 1.5)
  if (m.karatavuk) yumusak(m.karatavuk.gain, mevsim === 'ilkbahar' ? 1.5 * gunduz : 0, 1.5)
  yumusak(m.cirlak.gain, { ilkbahar: 0.15, yaz: 0.42, sonbahar: 0.2, kis: 0 }[mevsim] * k * kisik, 1.5)
  yumusak(m.yagmur.gain, yagmurVar ? 1.5 : 0, 1)
}
export function sesMevsim(yeni: Mevsim) {
  mevsim = yeni
  // ilkbahar kuşu yalnız ilkbaharda iner
  if (m && yeni === 'ilkbahar' && !m.karatavuk) {
    const mm = m, g = mm.c.createGain()
    g.gain.value = 0; g.connect(mm.doga); mm.karatavuk = g
    void indir(mm.c, 'karatavuk.m4a').then((b) => dongu(mm.c, b, g, PAY, PAY + 30)).catch(() => { if (mm.karatavuk === g) mm.karatavuk = null })
  }
  sesGece(gece)
}
/** Sahnedeki esintiyle birlikte kabarır ve diner (0–1,3). */
export function sesRuzgar(k: number) { esintiGucu = k; if (m) yumusak(m.esinti.gain, 1.5 * k * k + 0.1, 0.5) }
export function sesYagmur(v: boolean) { yagmurVar = v; sesGece(gece) }
export function sesSu(uzaklik: number) { if (m) yumusak(m.su.gain, 1.3 * Math.pow(Math.max(0, 1 - uzaklik / 9), 2), 0.3) }
export function sesIcerde(k: boolean) {
  icerde = k
  if (m) yumusak(m.ice.frequency, k ? 520 : 18000, 0.12)
}

/* ---------------- efektler ---------------- */
function parcaCal(ad: string, ses: number, hiz: number, gec = 0, hedef: AudioNode | undefined = m?.efekt) {
  const p = m?.parca[ad]
  if (!m || !p || !hedef || !sesAcikMi()) return
  const s = m.c.createBufferSource(), g = m.c.createGain()
  s.buffer = p.b; s.playbackRate.value = hiz; g.gain.value = ses
  s.connect(g).connect(hedef)
  s.start(m.c.currentTime + gec, p.bas, p.sure)
}
const oyna = () => 0.94 + Math.random() * 0.12

export function efekt(ad: Efekt) { parcaCal(ad, ad === 'olmaz' ? 0.5 : 0.75, oyna()) }
let sonAdim = -1
export function adimSesi(cim: boolean, kosuyor: boolean) {
  let i = Math.floor(Math.random() * 5)
  if (i === sonAdim) i = (i + 1) % 5
  sonAdim = i
  const kar = mevsim === 'kis' && cim
  parcaCal((kar ? 'kar' : cim ? 'cim' : 'tas') + i, (cim ? 0.3 : 0.2) * (kosuyor ? 1.35 : 1), oyna())
}
/** Ürken sürü havalanır. */
export function kanatSesi() { parcaCal('kanat', 0.5, oyna(), 0, m?.doga) }
/** Geceleri uzaktan, arada bir. */
function baykusOt() {
  if (!m || m.c.state !== 'running' || gece < 0.6 || yagmurVar || m.c.currentTime < m.baykus) return
  m.baykus = m.c.currentTime + 28 + Math.random() * 40
  parcaCal('baykus', 0.22 + Math.random() * 0.12, oyna(), 0, m.doga)
}
/** Kova dolması ve sulama: su bandı kısa süre açılır. */
export function suSesi(sure: number) {
  if (!m || !sesAcikMi()) return
  const c = m.c, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain(), s = c.createBufferSource()
  s.buffer = gurultu(c, sure + 0.6)
  f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2100, t + sure)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + 0.12); g.gain.setValueAtTime(1.1, t + sure * 0.7); g.gain.linearRampToValueAtTime(0, t + sure)
  s.connect(f).connect(g).connect(m.efekt); s.start(t); s.stop(t + sure + 0.1)
}

/** Balığın suya girip çıkışı: kısa bir şıpırtı; `guc` uzaklıkla azalır. */
export function sipirtiSesi(guc: number) {
  if (!m || guc < 0.03 || !sesAcikMi() || m.c.state !== 'running') return
  const c = m.c, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain(), s = c.createBufferSource()
  s.buffer = gurultu(c, 0.5)
  f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(520, t + 0.28)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9 * guc, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34)
  s.connect(f).connect(g).connect(m.doga); s.start(t); s.stop(t + 0.4)
}

let akis: { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode; c: AudioContext } | null = null
/** Kovadan dökülen su: akarken sürer, toprak doydukça incelir. `dolum` null: kesilir. */
export function suAkisi(dolum: number | null) {
  if (akis && (dolum === null || akis.c !== m?.c)) {
    const a = akis
    akis = null
    if (a.c.state !== 'closed') { a.g.gain.setTargetAtTime(0, a.c.currentTime, 0.06); a.s.stop(a.c.currentTime + 0.4) }
  }
  if (dolum === null || !m || !sesAcikMi()) return
  if (!akis) {
    const c = m.c, f = c.createBiquadFilter(), g = c.createGain(), s = c.createBufferSource()
    s.buffer = gurultu(c, 2); s.loop = true
    f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.value = 900 + 1200 * dolum
    g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, 0.08)
    s.connect(f).connect(g).connect(m.efekt); s.start()
    akis = { g, f, s, c }
  }
  akis.f.frequency.setTargetAtTime(900 + 1200 * dolum, m.c.currentTime, 0.1)
}

/* ---------------- kalimba ---------------- */
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
function tel(midi: number, t: number, guc: number, hedef: AudioNode) {
  if (!m) return
  const c = m.c, f = hz(midi)
  // temel + oktav + kısa süren metal tınısı
  for (const [k, v, s] of [[1, 1, 1.9], [2, 0.16, 0.8], [5.4, 0.1, 0.12]] as const) {
    if (f * k > 9000) continue
    const o = c.createOscillator(), g = c.createGain()
    o.frequency.value = f * k
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(guc * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + s)
    o.connect(g).connect(hedef); o.start(t); o.stop(t + s + 0.05)
  }
}
/** Coin: iki parlak nota. */
export function coinSesi() { if (m && sesAcikMi()) { const t = m.c.currentTime; tel(88, t, 0.22, m.efekt); tel(93, t + 0.07, 0.24, m.efekt) } }
/** Uçan sikke yerine vardı: her biri bir öncekinden tiz. */
export function sikkeSesi(no: number) { if (m && sesAcikMi()) { const t = m.c.currentTime; tel(86 + no * 2, t, 0.15, m.efekt); tel(93 + no * 2, t + 0.04, 0.11, m.efekt) } }
/** Toprak örtüldü, filiz çıkıyor. */
export function dikimSesi() { if (m && sesAcikMi()) { const t = m.c.currentTime + 0.18; [71, 74, 79].forEach((n, i) => tel(n, t + i * 0.09, 0.24, m!.efekt)) } }
/** Büyüme anı: toplanırken tırmanan hafif notalar, patlayınca dolgun akor. `topla` toplanma süresidir (sn). */
export function buyumeSesi(ulu: boolean, topla: number) {
  if (!m || !sesAcikMi()) return
  const t = m.c.currentTime
  if (topla) [67, 69, 71, 74, 76, 79, 81, 83].forEach((n, i) => tel(n, t + (i / 8) * topla, 0.07 + i * 0.014, m!.efekt))
  parcaCal('toprak', 0.9, 0.72, topla)
  parcaCal('kanat', 0.28, 0.8, topla)
  ;(ulu ? [55, 62, 67, 71, 74, 79, 83, 86, 91] : [62, 67, 71, 74, 79, 83]).forEach((n, i) => tel(n, t + topla + 0.05 + i * 0.045, 0.27, m!.efekt))
  if (ulu) [79, 83, 86, 91].forEach((n, i) => tel(n, t + topla + 0.95 + i * 0.16, 0.13, m!.efekt))
}
/** Ağaç büyüdü, kilit açıldı: yükselen beş nota. */
export function sevincSesi() { if (m && sesAcikMi()) { const t = m.c.currentTime; [67, 71, 74, 79, 83].forEach((n, i) => tel(n, t + i * 0.11, 0.3, m!.efekt)) } }

const GUNDUZ = [67, 69, 71, 74, 76, 79, 81, 83, 86] // sol majör beşli
const GECE = [64, 67, 69, 71, 74, 76, 79] // mi minör beşli
/** Dört ölçülük bir cümle kurar: bir motif, tekrarı ve kapanışı. Sonra uzun bir es verir. */
function muzikKur() {
  if (!m || m.c.state !== 'running' || ayar.muzik === 0 || m.sonraki > m.c.currentTime + 1) return
  const dizi = gece > 0.5 ? GECE : GUNDUZ, vurus = gece > 0.5 ? 0.98 : 0.8
  let t = Math.max(m.sonraki, m.c.currentTime + 0.1), i = 2 + Math.floor(Math.random() * 3)
  const ritim = [[1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2], [1, 1, 2], [1.5, 0.5, 2]][Math.floor(Math.random() * 4)]
  const adim = ritim.map(() => [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])
  for (let k = 0; k < 4; k++) {
    tel(dizi[0] - (k % 2 ? 5 : 12), t, 0.2, m.muzik) // bas teli
    ritim.forEach((r, n) => {
      const son = k === 3 && n === ritim.length - 1
      i = son ? 0 : Math.max(0, Math.min(dizi.length - 1, i + adim[n] * (k === 2 ? -1 : 1)))
      tel(dizi[i], t + (Math.random() - 0.5) * 0.02, 0.24 + Math.random() * 0.08, m!.muzik)
      t += r * vurus
    })
  }
  m.sonraki = t + vurus * (6 + Math.random() * 8)
}
