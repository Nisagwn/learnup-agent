import { aralik, type Kalip } from './motor.js'

const K = (ders: string, ad: string, konu: string, zorluk: Kalip['zorluk'], uret: Kalip['uret']): Kalip => ({ ad, ders, konu, zorluk, uret })
const ONCUL = ['Yalnız I', 'Yalnız II', 'Yalnız III', 'I ve II', 'I ve III', 'II ve III', 'I, II ve III']
const onculAd = (d: boolean[]) => { const n = d.flatMap((x, i) => (x ? [['I', 'II', 'III'][i]!] : [])); return n.length === 3 ? 'I, II ve III' : n.length === 1 ? `Yalnız ${n[0]}` : n.join(' ve ') }

export const FEN: Kalip[] = [
  K('Fizik', 'isi-denge', 'Isı Sıcaklık ve Genleşme', 'orta', (r) => {
    const m1 = r.tam(1, 5) * 100, m2 = r.tam(1, 5) * 100, a = r.tam(1, 3) * 10, b = r.tam(5, 9) * 10, s = (m1 * a + m2 * b) / (m1 + m2)
    if (m1 === m2 || !Number.isInteger(s)) return null
    return {
      soru: `Isıca yalıtılmış bir kapta $${a}\\ ^{\\circ}\\text{C}$ sıcaklığındaki $${m1}$ gram su ile $${b}\\ ^{\\circ}\\text{C}$ sıcaklığındaki $${m2}$ gram su karıştırılıyor. Isı alışverişi yalnızca sular arasında olduğuna göre karışımın denge sıcaklığı kaç $^{\\circ}\\text{C}$ olur?`,
      dogru: s, yanlis: [(a + b) / 2, (m2 * a + m1 * b) / (m1 + m2), s + 5, s - 5, b - a, s + 10], sina: () => aralik(a, b).find((t) => m1 * (t - a) === m2 * (b - t))!,
      cozum: `Alınan ısı verilen ısıya eşittir: $${m1}\\cdot(T-${a})=${m2}\\cdot(${b}-T)$. Buradan $T=${s}\\ ^{\\circ}\\text{C}$ bulunur. Kütleler farklı olduğu için sıcaklıkların ortalaması alınamaz.`,
    }
  }),
  K('Fizik', 'yuzen-cisim', 'Sıvıların Kaldırma Kuvveti', 'orta', (r) => {
    const n = r.sec([3, 4, 5]), b = r.tam(1, n - 1), ds = r.sec([1, 1.2, 0.8, 1.5]), dc = Math.round(((ds * b) / n) * 1000) / 1000
    if (Math.abs(dc * 100 - Math.round(dc * 100)) > 1e-9) return null
    const v = (x: number) => Math.round(x * 100) / 100
    return {
      soru: `Türdeş bir cisim, özkütlesi $${String(ds).replace('.', '{,}')}\\ \\text{g/cm}^3$ olan sıvıya bırakıldığında hacminin $\\dfrac{${n - b}}{${n}}$ kadarı sıvının dışında kalacak biçimde dengede duruyor. Buna göre cismin özkütlesi kaç $\\text{g/cm}^3$'tür?`,
      dogru: v(dc), yanlis: [v((ds * (n - b)) / n), v((ds * n) / b), v(ds), v(dc + 0.1), v(dc + 0.2), v(dc - 0.1)], sina: () => v(aralik(1, 300).map((i) => i / 100).find((d) => Math.abs(d * n - ds * b) < 1e-9) ?? NaN),
      cozum: `Yüzen cisimde ağırlık kaldırma kuvvetine eşittir: $d_c\\cdot V=d_s\\cdot V_{\\text{batan}}$. Batan hacim $\\dfrac{${b}}{${n}}V$ olduğundan $d_c=${String(ds).replace('.', '{,}')}\\cdot\\dfrac{${b}}{${n}}=${String(v(dc)).replace('.', '{,}')}$ bulunur. Dışarıda kalan kesri kullanmak en sık yapılan hatadır.`,
    }
  }),
  K('Fizik', 'direnc-akim', 'Elektrik', 'orta', (r) => {
    const [a, b] = r.sec([[3, 6], [4, 12], [6, 12], [10, 15], [12, 24], [20, 30]] as const), p = (a * b) / (a + b), c = r.tam(2, 8), I = r.tam(1, 4), V = I * (p + c)
    return {
      soru: `$${a}\\ \\Omega$ ve $${b}\\ \\Omega$'luk iki direnç birbirine paralel bağlanıyor, bunlara $${c}\\ \\Omega$'luk üçüncü bir direnç seri ekleniyor. Devrenin uçlarına $${V}$ volt gerilim uygulandığında $${c}\\ \\Omega$'luk dirençten geçen akım kaç amper olur? (Üretecin iç direnci önemsizdir.)`,
      dogru: I, yanlis: [V / (a + b + c), V / c, V / p, I + 1, I + 2, I + 3, I + 0.5], sina: () => aralik(1, 40).map((i) => i / 2).find((i) => { const u = V - i * c; return Math.abs(u / a + u / b - i) < 1e-9 })!,
      cozum: `Paralel bölümün eşdeğeri $\\dfrac{${a}\\cdot ${b}}{${a + b}}=${p}\\ \\Omega$, devrenin eşdeğeri $${p}+${c}=${p + c}\\ \\Omega$ olur. Seri direnç ana kol üzerindedir: $I=\\dfrac{${V}}{${p + c}}=${I}$ A.`,
    }
  }),
  K('Fizik', 'surtunme-oncul', 'İş Güç ve Enerji', 'orta', (r) => {
    const m = r.tam(1, 5), h = r.sec([2, 3, 4, 5, 8]), v = r.tam(2, 9), E = m * 10 * h, k = (m * v * v) / 2, kayip = E - k
    if (kayip <= 0 || !Number.isInteger(k)) return null
    const iddia = r.sec([[E, k, kayip], [E, kayip, k], [E, k, E], [k, k, kayip], [E, E, kayip]]), d = [iddia[0] === E, iddia[1] === k, iddia[2] === kayip]
    if (!d.some(Boolean) || k === kayip) return null
    return {
      soru: `Kütlesi $${m}$ kg olan bir cisim, yerden $${h}$ m yükseklikten durgun hâldeyken eğik bir düzlem üzerinde serbest bırakılıyor ve yere $${v}$ m/s hızla ulaşıyor. Yer çekimi ivmesi $10\\ \\text{m/s}^2$ alındığına göre\n\nI. Cismin başlangıçta yere göre potansiyel enerjisi $${iddia[0]}$ J'dür.\n\nII. Cismin yere ulaştığı andaki kinetik enerjisi $${iddia[1]}$ J'dür.\n\nIII. Yol boyunca ısıya dönüşen enerji $${iddia[2]}$ J'dür.\n\nyargılarından hangileri doğrudur?`,
      dogru: onculAd(d), yanlis: r.karistir(ONCUL.filter((x) => x !== onculAd(d))), sina: () => onculAd([iddia[0] === m * 10 * h, 2 * iddia[1]! === m * v ** 2, iddia[2]! * 2 === 2 * m * 10 * h - m * v ** 2]),
      cozum: `Potansiyel enerji $mgh=${E}$ J, kinetik enerji $\\dfrac{1}{2}mv^2=${k}$ J olur. Aradaki $${kayip}$ J ısıya dönüşmüştür. Buna göre doğru olanlar: ${onculAd(d)}.`,
    }
  }),
  K('Kimya', 'iyon-parcacik', 'Atom ve Periyodik Sistem', 'orta', (r) => {
    const y = r.sec([2, 3, -1, -2, -3, 1]), e = r.sec([10, 18, 36]), p = e + y, n = p + r.tam(0, 6)
    return {
      soru: `$X^{${Math.abs(y) === 1 ? '' : Math.abs(y)}${y > 0 ? '+' : '-'}}$ iyonunda $${e}$ elektron ve $${n}$ nötron bulunmaktadır. Buna göre $X$ atomunun kütle numarası kaçtır?`,
      dogru: p + n, yanlis: [e + n, e - y + n, p, p + n + 1, p + n - 1, p + n + 2], sina: () => aralik(1, 200).find((A) => A - n - y === e)!,
      cozum: y > 0 ? `İyon $${y}$ elektron vermiştir, proton sayısı $${e}+${y}=${p}$ olur. Kütle numarası $${p}+${n}=${p + n}$ bulunur.` : `İyon $${-y}$ elektron almıştır, proton sayısı $${e}-${-y}=${p}$ olur. Kütle numarası $${p}+${n}=${p + n}$ bulunur.`,
    }
  }),
  K('Kimya', 'mol-atom', 'Kimyasal Hesaplamalar', 'orta', (r) => {
    const [f, M, at, ad] = r.sec([['\\text{CO}_2', 44, 2, 'oksijen'], ['\\text{CH}_4', 16, 4, 'hidrojen'], ['\\text{NH}_3', 17, 3, 'hidrojen'], ['\\text{SO}_3', 80, 3, 'oksijen'], ['\\text{N}_2\\text{O}_5', 108, 5, 'oksijen']] as const), k = r.sec([0.25, 0.5, 1.5, 2, 2.5]), g = M * k
    if (!Number.isInteger(g)) return null
    return {
      soru: `$${g}$ gram $${f}$ bileşiğinde kaç mol ${ad} atomu bulunur? (Bileşiğin mol kütlesi: $${M}$ g/mol)`,
      dogru: k * at, yanlis: [k, k * at * 2, k * (at + 1), k * at + 1, (k * at) / 2, k * at + 0.5], sina: () => (g * at) / M,
      cozum: `Bileşiğin mol sayısı $\\dfrac{${g}}{${M}}=${String(k).replace('.', '{,}')}$ olur. Bir molekülde $${at}$ ${ad} atomu olduğundan ${ad} atomu $${String(k).replace('.', '{,}')}\\cdot ${at}=${String(k * at).replace('.', '{,}')}$ mol olur.`,
    }
  }),
  K('Kimya', 'derisim-su', 'Karışımlar', 'orta', (r) => {
    const m = r.tam(2, 8) * 50, y = r.sec([10, 20, 30, 40]), su = r.tam(1, 8) * 50, s = (m * y) / (m + su)
    if (!Number.isInteger(s)) return null
    return {
      soru: `Kütlece yüzde $${y}$'lik $${m}$ gram tuzlu su çözeltisine aynı sıcaklıkta $${su}$ gram saf su ekleniyor. Buna göre oluşan çözelti kütlece yüzde kaçlıktır?`,
      dogru: s, yanlis: [y / 2, (y * su) / (m + su), y - s, s + 2, s + 5, s - 1, s + 3], sina: () => aralik(1, 100).find((p) => p * (m + su) === y * m)!,
      cozum: `Tuz miktarı değişmez: $${m}\\cdot\\dfrac{${y}}{100}=${(m * y) / 100}$ gram. Çözeltinin yeni kütlesi $${m + su}$ gramdır. Yüzde $\\dfrac{${(m * y) / 100}}{${m + su}}\\cdot 100=${s}$ bulunur.`,
    }
  }),
]
