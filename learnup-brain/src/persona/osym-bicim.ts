/**
 * ÖSYM BİÇİM ÖLÇÜSÜ: 2018-2025 çıkmış sorulardan (şekilsiz olanlar) ders ders ölçüldü.
 * kelime = [alt çeyrek, ortanca, üst çeyrek] kök uzunluğu · oncul = "I. II. III." yargılı soru yüzdesi.
 * Yalnız istatistik taşır, soru metni taşımaz. Yeniden ölçüm: arac/osym_yakinlik.py
 */
const OLCU: Record<string, { kelime: [number, number, number]; oncul: number }> = {
  'Biyoloji': { kelime: [11, 22, 42], oncul: 41 },
  'Coğrafya': { kelime: [28, 37, 47], oncul: 31 },
  'Din Kültürü ve Ahlak Bilgisi': { kelime: [50, 64, 80], oncul: 7 },
  'Felsefe': { kelime: [69, 83, 90], oncul: 0 },
  'Fizik': { kelime: [43, 57, 76], oncul: 60 },
  'Kimya': { kelime: [28, 40, 54], oncul: 30 },
  'Mantık': { kelime: [9, 24, 48], oncul: 13 },
  'Matematik': { kelime: [33, 43, 60], oncul: 6 },
  'Psikoloji': { kelime: [24, 40, 64], oncul: 21 },
  'Sosyoloji': { kelime: [65, 76, 87], oncul: 3 },
  'Tarih': { kelime: [18, 29, 45], oncul: 16 },
  'Türk Dili ve Edebiyatı': { kelime: [40, 63, 84], oncul: 4 },
  'Türkçe': { kelime: [29, 63, 88], oncul: 4 },
}

export const bicimOlcusu = (ders: string) => OLCU[ders] ?? null

/** Yazarın görevine eklenen satırlar; ölçüsü olmayan derste boş. */
export function bicimTarifi(ders: string): string {
  const o = OLCU[ders]
  if (!o) return ''
  const [alt, orta, ust] = o.kelime
  return `BİÇİM ÖLÇÜSÜ (gerçek ÖSYM ${ders} soruları): kök çoğunlukla ${alt}-${ust} kelime, ortancası ${orta}. ` +
    `Uzunluğu DOLGUYLA değil durumla kur: kim, ne, hangi koşulda; her cümle çözümde gerekli bir bilgi taşısın.` +
    (o.oncul >= 25 ? ` Soruların yaklaşık %${o.oncul} kadarı "I., II., III." yargılıdır; birden çok soru yazıyorsan bu yapıyı da kullan.` : '') + '\n'
}
