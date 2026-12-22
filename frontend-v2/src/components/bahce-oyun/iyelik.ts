/** "Elif" → "Elif'in", "Ayşe" → "Ayşe'nin", "Uğur" → "Uğur'un": Türkçe ilgi eki, ünlü uyumuyla. */
export function iyelik(ad: string): string {
  const k = ad.toLocaleLowerCase('tr'), unlu = [...k].filter((h) => 'aeıioöuü'.includes(h)).at(-1) ?? 'e'
  const ek = { a: 'ın', ı: 'ın', e: 'in', i: 'in', o: 'un', u: 'un', ö: 'ün', ü: 'ün' }[unlu]!
  return `${ad}’${'aeıioöuü'.includes(k.at(-1) ?? '') ? 'n' : ''}${ek}`
}

/** Yapıştırılan linkten ya da elle yazılan koddan bahçe kodunu ayıklar. */
export function kodAyikla(metin: string): string | null {
  return /(?:^|\/bahce\/)([a-z0-9]{10})(?:[/?#].*)?$/.exec(metin.trim().toLowerCase())?.[1] ?? null
}
