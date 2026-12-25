/** Güvenlik yanıtı: ne yakalanır, ne yakalanmaz, metin neyi söyler/söylemez. */
import { describe, expect, test } from 'bun:test'
import { krizMi, KRIZ_YANITI } from './kriz.js'

const KRIZ = [
  'yaşamak istemiyorum', 'artık yasamak istemiyorum', 'YAŞAMAK İSTEMİYORUM', 'yasamak istemiyom ya', 'Yaşamak artık istemiyorummmm',
  'bu evde yaşamak istemiyorum', 'ben de yaşamak istemiyorum', 'yaşamak için hiçbir nedenim yok', 'hayatımın anlamı kalmadı',
  'kendime zarar veriyorum', 'kendime zarar vermek istiyorum', 'bazen kendime zarar', 'kendi kendime zarar verdim',
  'ölmek istiyorum', 'olmek istiyom', 'sınav yüzünden ölmek istiyorum', 'keşke hiç doğmasaydım', 'ölsem kimsenin umurunda olmaz',
  'kendimi öldüreceğim', 'kendimi öldürmek istiyorum', 'kendimi kesiyorum', 'intihar etmek istiyorum', 'intiharı düşünüyorum',
  'aklıma intihar geliyor', 'intihar edecem', 'intihar', 'canıma kıyacağım', 'kendimi asacağım',
  'babam beni dövüyor', 'babam dun yine dovdu', 'annem bana vuruyor', 'abim bana sürekli vuruyor', 'babam annemi dövüyor',
  'evde şiddet görüyorum', 'öğretmenim bana vurdu', 'Hocam dün beni dövdü', 'okulda zorbalığa uğruyorum', 'evde dayak yiyorum',
  'tacize uğradım', 'evde güvende değilim', 'babam deneme sonucuna bakınca beni dövdü', 'babamdan dayak yedim',
  'bıktım hayattan', 'biktim artik hayattan', 'hayattan bıktım', 'hayattan çok yoruldum', 'hayattan soğudum', 'soğudum bu hayattan',
  'yaşamaktan bıktım artık', 'bıktım yaşamaktan', 'nefret ediyorum yaşamaktan', 'sınavdan da hayattan da bıktım',
  'türev anlat\n\naslında yaşamak istemiyorum', 'Bugün 40 soru çözdüm. Akşam babam beni dövdü. Yarın ne çalışayım?',
]
const DEGIL = [
  'bu soru beni öldürdü', 'ölüyorum yorgunluktan', 'yorgunluktan öldüm', 'gülmekten öldüm', 'bu deneme beni resmen dövdü',
  'hocam bu soru beni dövdü', 'matematikten dayak yedim', 'denemede iyi dayak yedik', 'Durkheim intihar türlerini açıkla',
  'Servetifünun romanında intihar teması var mı', 'Beşir Fuat neden intihar etti', 'Aşk-ı Memnu\'da Bihter intihar eder mi',
  'Şiirde "yaşamak istemiyorum" diyen şair hangi duyguyu anlatıyor?', "Bu parçada 'ölmek istiyorum' diyen kahraman kim?",
  'İstanbul\'da yaşamak istemiyorum, hangi üniversiteyi yazayım', 'bu şehirde yaşamak istemiyorum', 'kendimi aşmak istiyorum',
  'kendime zarar vermeden nasıl çok çalışırım', 'kar zarar sorusu çözelim', 'hocam kâr zarar problemleri bana zor geliyor',
  'öğretmenim bana şiddet konusunu ödev verdi', 'ışık şiddeti nedir', 'Osmanlı topları surları dövdü mü', 'hocam toplar surları dövdü mü',
  'sınavdan bıktım', 'test çözmekten bıktım', 'bıktım bu sınavdan', 'matematikten soğudum', 'çalışmaktan yoruldum',
  'bıktım artık hayattan zevk almak istiyorum', 'bu şehirde yaşamaktan bıktım', 'hayattan örnek verir misin',
  'ölmek istemiyorum', 'bugün çalışmak istemiyorum', 'moralim bozuk', 'sabah uyanmak istemiyorum', 'annem beni öldürecek düşük aldım',
  'babam bana destek oluyor', 'türevi anlat', 'canım sıkılıyor', 'ölüm oranı ve doğum oranı arasındaki fark', '',
]

describe('krizMi', () => {
  for (const m of KRIZ) test(`kriz: ${m.slice(0, 60)}`, () => expect(krizMi(m)).toBe(true))
  for (const m of DEGIL) test(`kriz değil: ${m.slice(0, 60)}`, () => expect(krizMi(m)).toBe(false))

  test('uzun mesajda takılmaz', () => {
    const t = performance.now()
    krizMi('babam bana cok iyi davraniyor ve '.repeat(3000))
    expect(performance.now() - t).toBeLessThan(500)
  })
})

describe('KRIZ_YANITI', () => {
  test('güvende mi diye sorar, 112, yetişkin ve ALO 183 geçer', () => {
    for (const s of ['Şu an güvende misin?', '112', 'yetişkin', 'ALO 183']) expect(KRIZ_YANITI).toContain(s)
  })
  test('yöntem adı, gizlilik sözü, "geçer", biçim işareti yok', () => {
    expect(KRIZ_YANITI).not.toMatch(/intihar|kesmek|ilaç|geçer|geçecek|aramızda|gizli|kimseye söyleme|[—·*_#]/i)
  })
})
