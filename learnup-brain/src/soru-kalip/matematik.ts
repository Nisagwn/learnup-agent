import { aralik, kesir, obeb, okek, type Kalip } from './motor.js'

const M = (ad: string, konu: string, zorluk: Kalip['zorluk'], uret: Kalip['uret']): Kalip => ({ ad, ders: 'Matematik', konu, zorluk, uret })
const say = <T>(l: T[], f: (x: T) => boolean) => l.filter(f).length

export const MATEMATIK: Kalip[] = [
  M('carpim-en-az', 'Temel Kavramlar', 'orta', (r) => {
    const b0 = r.sec([2, 3, 4, 6]), p = b0 * r.sec([5, 6, 8, 9, 10]), q = b0 * r.sec([7, 9, 11, 12, 14])
    if (p === q) return null
    const hepsi: number[] = []
    for (let b = 1; b <= Math.min(p, q); b++) if (p % b === 0 && q % b === 0) { const a = p / b, c = q / b; if (a !== b && b !== c && a !== c) hepsi.push(a + b + c) }
    if (new Set(hepsi).size < 3) return null
    const g = obeb(p, q), aday = aralik(1, g).filter((b) => g % b === 0 && p / b !== b && q / b !== b)
    const enAz = Math.min(...aday.map((b) => p / b + q / b + b)), sirali = [...new Set(hepsi)].sort((a, b) => a - b)
    return {
      soru: `$a$, $b$ ve $c$ birbirinden farklı pozitif tam sayılar olmak üzere\n\n$$a\\cdot b=${p}\\qquad b\\cdot c=${q}$$\n\neşitlikleri veriliyor. Buna göre $a+b+c$ toplamı en az kaçtır?`,
      dogru: enAz, yanlis: [sirali[1]!, sirali[2]!, enAz - 1, enAz + 2, enAz + 3, enAz + 5], sina: () => sirali[0]!,
      cozum: `$b$ iki çarpımda da ortaktır, yani $${p}$ ile $${q}$ sayılarının ortak bölenidir. Toplam küçük olsun diye $b$ büyük seçilir ve sayıların birbirinden farklı olduğu denetlenir. En küçük toplam $b=${aday.find((b) => p / b + q / b + b === enAz)}$ için $${enAz}$ olur.`,
    }
  }),
  M('rakam-yer-degistir', 'Sayı Basamakları', 'orta', (r) => {
    const d = r.tam(2, 7)
    return {
      soru: `İki basamaklı bir doğal sayının rakamları yer değiştirdiğinde iki basamaklı yeni bir sayı elde ediliyor ve bu sayı ilk sayıdan $${9 * d}$ küçük oluyor. Buna göre bu koşulu sağlayan kaç farklı doğal sayı vardır?`,
      dogru: 9 - d, yanlis: [10 - d, d, 8 - d, 11 - d, 12 - d, 13 - d], sina: () => say(aralik(10, 99), (n) => { const t = (n % 10) * 10 + Math.floor(n / 10); return t >= 10 && n - t === 9 * d }),
      cozum: `Sayı $AB$ olsun. $AB-BA=9(A-B)=${9 * d}$ olduğundan $A-B=${d}$ bulunur. $B$ sıfır olamaz, çünkü $BA$ iki basamaklıdır. $B$ rakamı $1$ ile $${9 - d}$ arasındaki $${9 - d}$ değeri alabilir. $B=0$ sayılırsa yanlışlıkla $${10 - d}$ bulunur.`,
    }
  }),
  M('bolunme-rakam', 'Bölme ve Bölünebilme', 'orta', (r) => {
    const n = r.sec([12, 15, 18, 36, 45]), x = r.tam(1, 9), y = r.tam(1, 9)
    const c: [number, number][] = []
    for (const a of aralik(0, 9)) for (const b of aralik(0, 9)) if ((x * 1000 + a * 100 + y * 10 + b) % n === 0) c.push([a, b])
    const A = [...new Set(c.map(([a]) => a))], t = A.reduce((s, a) => s + a, 0)
    if (A.length < 2 || A.length > 5 || t < 5) return null
    const parca = { 12: [3, 4], 15: [3, 5], 18: [2, 9], 36: [4, 9], 45: [5, 9] }[n]!
    return {
      soru: `Dört basamaklı $${x}a${y}b$ doğal sayısı $${n}$ ile tam bölünebilmektedir. Buna göre $a$'nın alabileceği farklı değerlerin toplamı kaçtır?`,
      dogru: t, yanlis: [t - A[0]!, t - A[A.length - 1]!, t + 9, t + 3, t - 3, t + 2, t + 1], sina: () => { const s = new Set<number>(); for (let m = Math.ceil((x * 1000) / n) * n; m < (x + 1) * 1000; m += n) if (Math.floor(m / 10) % 10 === y) s.add(Math.floor(m / 100) % 10); return [...s].reduce((p, q) => p + q, 0) },
      cozum: `$${n}=${parca[0]}\\cdot ${parca[1]}$ olduğundan sayı hem $${parca[0]}$ hem $${parca[1]}$ ile bölünmelidir. Önce $b$, sonra rakamlar toplamından $a$ bulunur: ${c.map(([a, b]) => `$b=${b}$ için $a=${a}$`).join(', ')}. Farklı $a$ değerlerinin toplamı $${t}$ olur.`,
    }
  }),
  M('sefer-okek', 'EBOB ve EKOK', 'orta', (r) => {
    const [a, b, c] = r.karistir([12, 15, 18, 20, 24, 30, 36, 40, 45]).slice(0, 3).sort((x, y) => x - y) as [number, number, number]
    const e = okek(okek(a, b), c)
    if (e > 420 || e === c || e <= 60) return null
    const saat = (dk: number) => { const m = 8 * 60 + dk; return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}` }
    return {
      soru: `Bir terminalden üç farklı hatta sırasıyla $${a}$, $${b}$ ve $${c}$ dakikada bir otobüs kalkmaktadır. Üç hattın otobüsleri saat 08.00'de aynı anda kalktığına göre, bir sonraki kez aynı anda kalkacakları saat kaçtır?`,
      dogru: saat(e), yanlis: [okek(a, b), okek(b, c), okek(a, c), a + b + c, e + 60, e - 60, e / 2].filter((d) => d > 0 && Number.isInteger(d)).map(saat), sina: () => { let t = 1; while (t % a || t % b || t % c) t++; return saat(t) },
      cozum: `Aynı anda kalkış, üç sürenin en küçük ortak katında olur. $\\text{EKOK}(${a},${b},${c})=${e}$ dakikadır. 08.00'e $${e}$ dakika eklenince ${saat(e)} bulunur.`,
    }
  }),
  M('fidan-obeb', 'EBOB ve EKOK', 'orta', (r) => {
    const g = r.sec([4, 6, 8, 12]), x = g * r.tam(5, 12), y = g * r.tam(3, 9)
    if (x <= y || obeb(x, y) !== g) return null
    const n = (2 * (x + y)) / g
    return {
      soru: `Kenar uzunlukları $${x}$ metre ve $${y}$ metre olan dikdörtgen biçimindeki bir bahçenin çevresine, köşelere de birer tane gelecek ve aralarındaki uzaklık metre cinsinden aynı tam sayı olacak biçimde fidan dikilecektir. Buna göre en az kaç fidan gerekir?`,
      dogru: n, yanlis: [n + 1, n / 2, n - 4, n + 4, n * 2], sina: () => Math.min(...aralik(1, y).filter((d) => x % d === 0 && y % d === 0).map((d) => (2 * x + 2 * y) / d)),
      cozum: `Fidan sayısı en az olsun diye aralık en büyük seçilir: $\\text{EBOB}(${x},${y})=${g}$ metre. Çevre $2(${x}+${y})=${2 * (x + y)}$ metredir. Kapalı bir çevrede fidan sayısı aralık sayısına eşittir: $${2 * (x + y)}:${g}=${n}$.`,
    }
  }),
  M('depo-kesir', 'Rasyonel Sayılar', 'orta', (r) => {
    const [p, q] = r.sec([[1, 4], [2, 5], [1, 3], [3, 8], [1, 6]] as const), [s, t] = r.sec([[2, 3], [3, 4], [5, 6], [7, 8], [4, 5]] as const)
    const pay = s * q - p * t, V = okek(q, t) * r.tam(2, 6), x = (V * pay) / (q * t)
    if (pay <= 0 || !Number.isInteger(x)) return null
    return {
      soru: `Bir su deposunun ${kesir(p, q)}'${{ 4: 'i', 5: 'i', 3: 'i', 8: 'i', 6: 'sı' }[q] ?? 'i'} doludur. Depoya $${x}$ litre su eklendiğinde deponun ${kesir(s, t)}'${{ 3: 'ü', 4: 'ü', 6: 'sı', 8: 'i', 5: 'ü' }[t] ?? 'i'} dolmaktadır. Buna göre deponun tamamı kaç litre su alır?`,
      dogru: V, yanlis: [(V * s) / t, V - x, V + x, (x * t) / s, (V * p) / q, V + q * t], sina: () => aralik(1, 2000).find((v) => Math.abs((v * p) / q + x - (v * s) / t) < 1e-9)!,
      cozum: `Eklenen su, iki doluluk arasındaki farktır: ${kesir(s, t)} $-$ ${kesir(p, q)} $=$ ${kesir(pay, q * t)}. Bu kesrin karşılığı $${x}$ litre olduğundan deponun tamamı $${V}$ litredir.`,
    }
  }),
  M('esitsizlik-en-buyuk', 'Basit Eşitsizlikler', 'orta', (r) => {
    const a = r.tam(-6, 1), b = a + r.tam(4, 8), c = r.tam(-5, 1), d = c + r.tam(3, 7), k = r.tam(2, 4), m = r.tam(2, 3)
    const ust = k * b - m * c
    return {
      soru: `$x$ ve $y$ birer gerçel sayı olmak üzere\n\n$$${a}<x<${b}\\qquad ${c}<y<${d}$$\n\neşitsizlikleri veriliyor. Buna göre $${k}x-${m}y$ ifadesinin alabileceği en büyük tam sayı değeri kaçtır?`,
      dogru: ust - 1, yanlis: [ust, k * (b - 1) - m * (c + 1), k * b - m * d - 1, ust - 2, ust + 1, ust - 3],
      sina: () => { let e = -1e9; for (let i = 1; i < 400; i++) e = Math.max(e, k * (b - i / 1e4) - m * (c + i / 1e4)); return Math.floor(e) },
      cozum: `En büyük değer için $x$ üst sınıra, $y$ alt sınıra yaklaşır: $${k}x-${m}y<${k}\\cdot(${b})-${m}\\cdot(${c})=${ust}$. Sınır değer alınmadığı için en büyük tam sayı $${ust - 1}$ olur. $x$ ve $y$ değerlerini tam sayı sanan $${k * (b - 1) - m * (c + 1)}$ bulur.`,
    }
  }),
  M('mutlak-iki-kosul', 'Mutlak Değer', 'zor', (r) => {
    const a = r.tam(1, 5), b = r.tam(4, 8), c = a + r.tam(1, 4), d = r.tam(2, 4)
    const n = say(aralik(-40, 40), (x) => Math.abs(x - a) <= b && Math.abs(x - c) > d)
    if (n < 3) return null
    const ara = (alt: number, ust: number, l: number, u: number) => Math.max(0, Math.min(ust, u) - Math.max(alt, l) + 1)
    return {
      soru: `$$|x-${a}|\\le ${b}$$\n\n$$|x-${c}|>${d}$$\n\neşitsizliklerinin ikisini de sağlayan kaç farklı $x$ tam sayısı vardır?`,
      dogru: n, yanlis: [2 * b + 1, n + 2, n - 1, n + 1, n - 2, 2 * d + 1], sina: () => 2 * b + 1 - ara(c - d, c + d, a - b, a + b),
      cozum: `Birinci koşul $${a - b}\\le x\\le ${a + b}$ verir, burada $${2 * b + 1}$ tam sayı vardır. İkinci koşul $${c - d}\\le x\\le ${c + d}$ aralığındaki sayıları dışarıda bırakır. İki aralığın ortağında $${2 * b + 1 - n}$ tam sayı olduğundan geriye $${n}$ kalır.`,
    }
  }),
  M('uslu-yerine-koy', 'Üslü Sayılar', 'orta', (r) => {
    const t = r.sec([2, 3, 5]), k = r.tam(3, 9), m = r.tam(1, 2), n = r.tam(1, 2)
    if (k % t === 0) return null
    const c = k * k * t ** (2 * m) - k * t ** n
    return {
      soru: `$$${t}^{x}=${k}$$\n\nolduğuna göre $${t * t}^{\\,x+${m}}-${t}^{\\,x+${n}}$ ifadesinin değeri kaçtır?`,
      dogru: c, yanlis: [k * k * t ** m - k * t ** n, 2 * k * t ** (2 * m) - k * t ** n, k * k + t ** (2 * m) - k - t ** n, k * k * t ** (2 * m) - k - t ** n, c + k, c - k], sina: () => { const x = Math.log(k) / Math.log(t); return Math.round((t * t) ** (x + m) - t ** (x + n)) },
      cozum: `$${t * t}^{x+${m}}=(${t}^{x})^2\\cdot ${t}^{${2 * m}}=${k * k}\\cdot ${t ** (2 * m)}=${k * k * t ** (2 * m)}$ ve $${t}^{x+${n}}=${k}\\cdot ${t ** n}=${k * t ** n}$ olur. Fark $${c}$ bulunur.`,
    }
  }),
  M('koklu-toplam', 'Köklü Sayılar', 'kolay', (r) => {
    const k = r.sec([2, 3, 5, 6, 7]), [a, b, c] = r.karistir([2, 3, 4, 5, 6, 7]).slice(0, 3) as [number, number, number], s = a + b - c
    if (s < 2) return null
    const y = (n: number) => (n === 1 ? `$\\sqrt{${k}}$` : `$${n}\\sqrt{${k}}$`)
    return {
      soru: `$$\\sqrt{${a * a * k}}+\\sqrt{${b * b * k}}-\\sqrt{${c * c * k}}$$\n\nişleminin sonucu kaçtır?`, bicim: y,
      dogru: s, yanlis: [a + b + c, s + 1, s - 1, s + 2, a + b, s + 3], sina: () => Math.round((Math.sqrt(a * a * k) + Math.sqrt(b * b * k) - Math.sqrt(c * c * k)) / Math.sqrt(k)),
      cozum: `Kök içindeki tam kareler dışarı çıkar: $${a}\\sqrt{${k}}+${b}\\sqrt{${k}}-${c}\\sqrt{${k}}$. Aynı köklerin katsayıları toplanır, sonuç ${y(s)} olur.`,
    }
  }),
  M('ozdeslik', 'Çarpanlara Ayırma', 'orta', (r) => {
    const x = r.tam(4, 12), y = r.tam(1, x - 2), f = x - y, c = x * y, s = x * x + y * y
    return {
      soru: `$$x-y=${f}\\qquad x\\cdot y=${c}$$\n\nolduğuna göre $x^2+y^2$ ifadesinin değeri kaçtır?`,
      dogru: s, yanlis: [f * f - 2 * c, f * f, f * f + c, f * f + 4 * c, s + f], sina: () => { for (let a = -200; a <= 200; a++) { const b = a - f; if (a * b === c) return a * a + b * b } return NaN },
      cozum: `$(x-y)^2=x^2-2xy+y^2$ olduğundan $x^2+y^2=(x-y)^2+2xy=${f * f}+${2 * c}=${s}$ bulunur. İşareti ters alan $${f * f - 2 * c}$ bulur.`,
    }
  }),
  M('ters-oranti', 'Oran ve Orantı', 'orta', (r) => {
    const [a, b, c] = r.sec([[2, 3, 6], [3, 4, 6], [4, 6, 12], [2, 5, 10], [3, 6, 9], [4, 5, 10]] as const), e = okek(okek(a, b), c)
    const p = [e / a, e / b, e / c], k = r.tam(4, 15) * 10, T = k * (p[0]! + p[1]! + p[2]!)
    return {
      soru: `Bir dede, $${T}$ lirayı yaşları $${a}$, $${b}$ ve $${c}$ olan üç torununa yaşlarıyla ters orantılı olacak biçimde paylaştırıyor. Buna göre en küçük torun kaç lira alır?`,
      dogru: k * p[0]!, yanlis: [k * p[1]!, k * p[2]!, (T * c) / (a + b + c), k * (p[0]! + 1), k * (p[0]! - 1), k * (p[0]! + 2)], sina: () => T / a / (1 / a + 1 / b + 1 / c),
      cozum: `Ters orantıda paylar $\\dfrac{1}{${a}},\\ \\dfrac{1}{${b}},\\ \\dfrac{1}{${c}}$ ile, yani $${p.join(',\\ ')}$ ile doğru orantılıdır. $${p.join('+')}=${p[0]! + p[1]! + p[2]!}$ pay $${T}$ lira ise bir pay $${k}$ liradır. En küçük torun $${p[0]}$ pay, yani $${k * p[0]!}$ lira alır.`,
    }
  }),
  M('zam-indirim', 'Problemler', 'orta', (r) => {
    const z = r.sec([20, 25, 40, 50, 60]), i = r.sec([10, 20, 25, 30, 40]), f = r.tam(4, 30) * 20, s = (f * (100 + z) * (100 - i)) / 1e4
    if (!Number.isInteger(s) || z === i) return null
    return {
      soru: `Bir mağaza, bir ürünün fiyatına önce yüzde $${z}$ zam yapmış, bir süre sonra zamlı fiyat üzerinden yüzde $${i}$ indirim uygulamıştır. Ürünün son fiyatı $${s}$ lira olduğuna göre, zamdan önceki fiyatı kaç liradır?`,
      dogru: f, yanlis: [(s * 100) / (100 + z - i), s, (f * (100 + z)) / 100, f + 20, f - 20, f + 40], sina: () => aralik(1, 2000).find((x) => x * (100 + z) * (100 - i) === s * 1e4)!,
      cozum: `Fiyat $x$ olsun. $x\\cdot\\dfrac{${100 + z}}{100}\\cdot\\dfrac{${100 - i}}{100}=${s}$ eşitliğinden $x=${f}$ bulunur. İndirim zamlı fiyattan yapıldığı için yüzdeler doğrudan çıkarılamaz.`,
    }
  }),
  M('gidis-donus', 'Problemler', 'orta', (r) => {
    const [a, b] = r.sec([[60, 90], [40, 60], [80, 120], [60, 120], [70, 105], [50, 75]] as const), t = r.sec([5, 10, 15, 20]) / 5 + r.tam(0, 6), d = (t * a * b) / (a + b)
    if (!Number.isInteger(d) || t < 2) return null
    return {
      soru: `Bir araç, $A$ kentinden $B$ kentine saatte ortalama $${a}$ kilometre hızla gitmiş, hiç beklemeden aynı yoldan saatte ortalama $${b}$ kilometre hızla dönmüştür. Yolculuğun tamamı $${t}$ saat sürdüğüne göre $A$ ile $B$ arası kaç kilometredir?`,
      dogru: d, yanlis: [((a + b) / 2) * (t / 2), 2 * d, a * (t / 2), b * (t / 2), d + 30, d - 20], sina: () => aralik(1, 3000).find((x) => Math.abs(x / a + x / b - t) < 1e-9)!,
      cozum: `Yol $x$ km olsun. $\\dfrac{x}{${a}}+\\dfrac{x}{${b}}=${t}$ eşitliğinden $x=${d}$ bulunur. Hızların ortalamasını almak yanıltır, çünkü araç yavaş giderken daha uzun süre harcar.`,
    }
  }),
  M('tarife-esitlik', 'Problemler', 'orta', (r) => {
    const k = r.tam(4, 16), m1 = r.tam(6, 12), m2 = m1 + r.tam(2, 5), a2 = r.tam(3, 8) * 5, a1 = a2 + k * (m2 - m1)
    if (a1 > 120) return null
    return {
      soru: `Bir kentteki iki kurye şirketinden birincisi $${a1}$ lira sabit ücrete ek olarak kilometre başına $${m1}$ lira, ikincisi $${a2}$ lira sabit ücrete ek olarak kilometre başına $${m2}$ lira almaktadır. Aynı uzaklığa gönderilen bir paket için iki şirketin istediği ücret eşit olduğuna göre bu ücret kaç liradır?`,
      dogru: a1 + k * m1, yanlis: [k, a1 + k * m2, a2 + k * m1, a1 + (k + 1) * m1, a1 + (k - 1) * m1, a1 + a2], sina: () => { const x = aralik(1, 100).find((n) => a1 + n * m1 === a2 + n * m2)!; return a2 + x * m2 },
      cozum: `Uzaklık $x$ km olsun. $${a1}+${m1}x=${a2}+${m2}x$ eşitliğinden $x=${k}$ bulunur. Sorulan uzaklık değil ücrettir: $${a1}+${m1}\\cdot ${k}=${a1 + k * m1}$ lira.`,
    }
  }),
  M('yas-toplam', 'Problemler', 'orta', (r) => {
    const c = r.tam(4, 12), k = r.tam(3, 5), n = r.tam(4, 14), a = c * k
    const m = (a + n) / (c + n)
    if (a > 50 || a - c < 20 || !Number.isInteger(m) || m < 2) return null
    return {
      soru: `Bugün bir annenin yaşı, kızının yaşının $${k}$ katıdır. $${n}$ yıl sonra annenin yaşı, kızının yaşının $${m}$ katı olacaktır. Buna göre anne bugün kaç yaşındadır?`,
      dogru: a, yanlis: [a + n, c, a - k, a + k, c + n, a - 2 * k, a + 2 * k], sina: () => k * aralik(1, 60).find((x) => k * x + n === m * (x + n))!,
      cozum: `Kızın yaşı $x$ ise annenin yaşı $${k}x$ olur. $${k}x+${n}=${m}(x+${n})$ eşitliğinden $x=${c}$ bulunur. Annenin bugünkü yaşı $${k}\\cdot ${c}=${a}$ olur.`,
    }
  }),
  M('isci-havuz', 'Problemler', 'zor', (r) => {
    const [a, b] = r.sec([[6, 12], [10, 15], [12, 24], [20, 30], [12, 36], [15, 30], [18, 36], [9, 18], [8, 24], [20, 60], [24, 40]] as const), t = r.tam(1, 6)
    const birlikte = (1 - t / b) / (1 / a + 1 / b)
    if (!Number.isInteger(birlikte) || birlikte < 2) return null
    return {
      soru: `Bir işi tek başına usta $${a}$ günde, çırak $${b}$ günde bitirebilmektedir. İşe önce çırak başlamış ve $${t}$ gün tek başına çalışmış, sonra usta da ona katılmıştır. Buna göre işin tamamı kaç günde bitmiştir?`,
      dogru: t + birlikte, yanlis: [birlikte, (a * b) / (a + b), (a * b) / (a + b) + t, t + birlikte + 1, t + birlikte - 1, t + birlikte + 2, a - 1],
      sina: () => { let is = 0, g = 0; const E = okek(a, b); while (is < E) { is += E / b + (g >= t ? E / a : 0); g++ } return is === E ? g : NaN },
      cozum: `Çırak $${t}$ günde işin ${kesir(t, b)} kadarını yapar. İkisi birlikte bir günde ${kesir(a + b, a * b)} iş yapar, kalan ${kesir(b - t, b)} iş $${birlikte}$ günde biter. İşin tamamı $${t}+${birlikte}=${t + birlikte}$ gün sürer.`,
    }
  }),
  M('kume-ikisi', 'Kümeler', 'orta', (r) => {
    const f = r.tam(12, 22), b = r.tam(9, 18), h = r.tam(2, 7), i = r.tam(3, 7), n = f + b - i + h
    if (n > 40 || f === b) return null
    return {
      soru: `$${n}$ kişilik bir sınıfta satranç kulübüne üye $${f}$, tiyatro kulübüne üye $${b}$ öğrenci vardır. Bu iki kulüpten hiçbirine üye olmayan $${h}$ öğrenci olduğuna göre, yalnızca satranç kulübüne üye olan kaç öğrenci vardır?`,
      dogru: f - i, yanlis: [i, b - i, f, n - b, f - i - h, f - i + 1, f - i - 1], sina: () => aralik(0, f).find((yalniz) => yalniz + b + h === n)!,
      cozum: `En az bir kulübe üye $${n}-${h}=${n - h}$ öğrenci vardır. İkisine de üye olan $${f}+${b}-${n - h}=${i}$ öğrencidir. Yalnızca satranca üye olan $${f}-${i}=${f - i}$ öğrencidir.`,
    }
  }),
  M('fonksiyon-ic', 'Fonksiyonlar', 'orta', (r) => {
    const a = r.tam(2, 4), b = r.tam(1, 5), p = r.tam(2, 6), q = r.tam(-6, 8), x = r.tam(2, 6), k = a * x + b, c = p * x + q
    if (!q || x === k) return null
    return {
      soru: `Gerçel sayılar kümesinde tanımlı $f$ fonksiyonu için\n\n$$f(${a}x+${b})=${p}x${q < 0 ? q : '+' + q}$$\n\neşitliği sağlanıyor. Buna göre $f(${k})$ değeri kaçtır?`,
      dogru: c, yanlis: [p * k + q, c + p, c - p, p * (k - b) + q, c + a, c - a, c + 1], sina: () => { const m = p / a, n = q - (p * b) / a; return m * k + n },
      cozum: `$f(${k})$ için içerideki ifade $${k}$ olmalıdır: $${a}x+${b}=${k}$, $x=${x}$. Bu değer sağ tarafa yazılır: $${p}\\cdot ${x}${q < 0 ? q : '+' + q}=${c}$. $x$ yerine $${k}$ yazan $${p * k + q}$ bulur.`,
    }
  }),
  M('polinom-kalan', 'Polinomlar', 'orta', (r) => {
    const a = r.tam(1, 4), b = a + r.tam(1, 3), m = r.tam(-3, 4), n = r.tam(-5, 6), k = m * a + n, l = m * b + n
    if (!m || !n) return null
    const y = `$${m === 1 ? '' : m === -1 ? '-' : m}x${n < 0 ? n : '+' + n}$`
    const s = (p: number, q: number) => `$${p === 1 ? '' : p === -1 ? '-' : p}x${q < 0 ? q : '+' + q}$`
    return {
      soru: `Bir $P(x)$ polinomunun $x-${a}$ ile bölümünden $${k}$, $x-${b}$ ile bölümünden $${l}$ kalanı elde ediliyor. Buna göre $P(x)$ polinomunun $(x-${a})(x-${b})$ ile bölümünden kalan aşağıdakilerden hangisidir?`,
      dogru: y, yanlis: [[n, m], [-m, n], [m, -n], [k, l], [m + 1, n], [m, n + 1]].filter(([p, q]) => p && q).map(([p, q]) => s(p!, q!)),
      sina: () => { const e = (l - k) / (b - a); return s(e, k - e * a) },
      cozum: `Kalan en çok birinci derecedendir: $mx+n$. $P(${a})=${k}$ ve $P(${b})=${l}$ olduğundan $${a === 1 ? '' : a}m+n=${k}$, $${b}m+n=${l}$ yazılır. Buradan $m=${m}$, $n=${n}$ ve kalan ${y} bulunur.`,
    }
  }),
  M('kokler-toplam', 'İkinci Dereceden Denklemler', 'orta', (r) => {
    const s = r.tam(3, 9), p = r.tam(1, 6), k = r.tam(1, 3)
    if (s * s <= 4 * p) return null
    const c = p + k * s + k * k
    return {
      soru: `$$x^2-${s}x+${p}=0$$\n\ndenkleminin kökleri $x_1$ ve $x_2$'dir. Buna göre $(x_1+${k})(x_2+${k})$ çarpımı kaçtır?`,
      dogru: c, yanlis: [p - k * s + k * k, p + k * s, p + k * k, c + k, c - 1, c + 2], sina: () => { const d = Math.sqrt(s * s - 4 * p); return Math.round(((s + d) / 2 + k) * ((s - d) / 2 + k) * 1e6) / 1e6 },
      cozum: `$x_1+x_2=${s}$ ve $x_1x_2=${p}$ olur. Çarpım açılır: $x_1x_2+${k === 1 ? '' : k}(x_1+x_2)+${k * k}=${p}+${k * s}+${k * k}=${c}$.`,
    }
  }),
  M('raf-yan-yana', 'Permütasyon ve Kombinasyon', 'orta', (r) => {
    const m = r.tam(2, 4), t = r.tam(2, 6 - m), n = m + t, F = (x: number): number => (x < 2 ? 1 : x * F(x - 1))
    const c = F(t + 1) * F(m)
    return {
      soru: `Birbirinden farklı $${m}$ matematik ve $${t}$ tarih kitabı bir rafa yan yana dizilecektir. Matematik kitaplarının tamamı yan yana olacak biçimde bu kitaplar kaç farklı şekilde dizilebilir?`,
      dogru: c, yanlis: [F(t + 1), F(n), F(m) * F(t), 2 * F(m) * F(t), F(n) - c, c * 2],
      sina: () => { let s = 0; const gez = (d: number[], k: number[]) => { if (!k.length) { const y = d.map((v, i) => (v < m ? i : -1)).filter((i) => i >= 0); if (y[y.length - 1]! - y[0]! === m - 1) s++; return } k.forEach((v, i) => gez([...d, v], [...k.slice(0, i), ...k.slice(i + 1)])) }; gez([], aralik(0, n - 1)); return s },
      cozum: `Yan yana duracak $${m}$ matematik kitabı tek kitap sayılır. Böylece $${t + 1}$ nesne $${t + 1}!$ biçimde, matematik kitapları kendi içinde $${m}!$ biçimde dizilir: $${F(t + 1)}\\cdot ${F(m)}=${c}$.`,
    }
  }),
  M('iki-torba', 'Olasılık', 'orta', (r) => {
    const [a, b, c, d] = [r.tam(2, 5), r.tam(2, 5), r.tam(1, 5), r.tam(2, 5)] as [number, number, number, number], A = a + b, C = c + d
    const pay = a * (c + 1) + b * c, py = A * (C + 1)
    const s = [[pay, py], [a * c + b * (c + 1), py], [a + c, A + C], [c, C], [c + 1, C + 1], [a * (c + 1), py], [b * c, py]].map(([p, q]) => kesir(p!, q!))
    return {
      soru: `Birinci torbada $${a}$ kırmızı, $${b}$ beyaz; ikinci torbada $${c}$ kırmızı, $${d}$ beyaz bilye vardır. Birinci torbadan rastgele bir bilye alınıp rengine bakılmadan ikinci torbaya atılıyor. Daha sonra ikinci torbadan rastgele çekilen bir bilyenin kırmızı olma olasılığı kaçtır?`,
      dogru: s[0]!, yanlis: s.slice(1), sina: () => { let k = 0, t = 0; for (let i = 0; i < A; i++) for (let j = 0; j <= C; j++) { t++; const kir = j < C ? j < c : i < a; if (kir) k++ } return kesir(k, t) },
      cozum: `Atılan bilye kırmızıysa ikinci torbada $${c + 1}$, beyazsa $${c}$ kırmızı olur; toplam $${C + 1}$ bilye vardır. Olasılık $\\dfrac{${a}}{${A}}\\cdot\\dfrac{${c + 1}}{${C + 1}}+\\dfrac{${b}}{${A}}\\cdot\\dfrac{${c}}{${C + 1}}$, yani ${s[0]} olur.`,
    }
  }),
  M('ortalama-ayrilan', 'Veri ve İstatistik', 'orta', (r) => {
    const n = r.tam(6, 12), o = r.tam(60, 80), y = o + r.sec([-2, -1, 1, 2, 3]), k = r.sec([1, 2]), t = n * o - (n - k) * y, x = t / k
    if (!Number.isInteger(x) || x < 20 || x > 100) return null
    return {
      soru: `$${n}$ öğrencinin girdiği bir sınavın not ortalaması $${o}$ olarak hesaplanıyor. ${k === 1 ? 'Bir öğrencinin notu' : 'İki öğrencinin notu'} çıkarıldığında kalan notların ortalaması $${y}$ olmaktadır. Buna göre çıkarılan ${k === 1 ? 'not' : 'iki notun ortalaması'} kaçtır?`,
      dogru: x, yanlis: [2 * o - y, o, n * o - n * y + o, x + 5, x - 5, x + 2, x - 3], sina: () => aralik(0, 100).find((v) => Math.abs((n * o - k * v) / (n - k) - y) < 1e-9)!,
      cozum: `Notların toplamı $${n}\\cdot ${o}=${n * o}$, kalanların toplamı $${n - k}\\cdot ${y}=${(n - k) * y}$ olur. Aradaki fark $${t}$${k === 1 ? ' çıkarılan nottur.' : ` iki notun toplamıdır, ortalaması $${x}$ olur.`}`,
    }
  }),
]
