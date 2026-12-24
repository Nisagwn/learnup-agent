/** Dersler arasında sırayla dolaşarak `adet` kimlik seçer: 10 sorunun 8'i Matematik olmasın. */
export function dengeliSec(satirlar: { id: string; subject: string }[], adet: number, rastgele: () => number = Math.random): string[] {
  const gruplar = new Map<string, string[]>()
  for (const s of satirlar) gruplar.set(s.subject, [...(gruplar.get(s.subject) ?? []), s.id])
  const karistir = <T>(l: T[]): T[] => l.map((v) => [rastgele(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  const listeler = karistir([...gruplar.values()]).map(karistir)
  const secilen: string[] = []
  for (let tur = 0; secilen.length < adet && listeler.some((l) => l.length > tur); tur++) {
    for (const l of listeler) if (l[tur] && secilen.length < adet) secilen.push(l[tur])
  }
  return secilen
}
