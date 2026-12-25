import { afterEach, expect, test } from 'bun:test'
import { iste, sunucuMesaji } from './istek'

const asil = globalThis.fetch
afterEach(() => { globalThis.fetch = asil })
const sahte = (f: (init: RequestInit) => Promise<Response>) => { globalThis.fetch = ((_: string, init: RequestInit) => f(init)) as typeof fetch }
const asili = (init: RequestInit) => new Promise<Response>((_, red) => init.signal!.addEventListener('abort', () => red(new DOMException('x', 'AbortError'))))

test('kopan ve asılı kalan istek sade Türkçe hata verir', async () => {
  sahte(() => Promise.reject(new TypeError('Failed to fetch')))
  await expect(iste('/api/v1/answers')).rejects.toThrow('Sunucuya ulaşılamadı')
  sahte(asili)
  await expect(iste('/api/v1/answers', {}, 10)).rejects.toThrow('Sunucuya ulaşılamadı')
})
test('uzun süren uçta süre sınırı yok', async () => {
  sahte((init) => Promise.race([asili(init), new Promise<Response>((r) => setTimeout(() => r(Response.json({ tamam: 1 })), 40))]))
  expect(await (await iste('/api/v1/agents/pusula', {}, 5)).json()).toEqual({ tamam: 1 })
})
test('ekranın kendi iptali AbortError kalır', async () => {
  sahte(asili)
  const c = new AbortController()
  const p = iste('/api/v1/mastery', { signal: c.signal })
  c.abort()
  await expect(p).rejects.toHaveProperty('name', 'AbortError')
})
test('sunucunun Türkçe mesajı kalır, makine kodu gösterilmez', () => {
  expect(sunucuMesaji({ error: 'kota', message: 'Sınır aşıldı.' })).toBe('Sınır aşıldı.')
  expect(sunucuMesaji({ error: 'Bu ödev size atanmamış.' })).toBe('Bu ödev size atanmamış.')
  expect(sunucuMesaji({ error: 'not_found' })).toBe(sunucuMesaji({}))
})
