import { redisTry } from '../clients/redis.js'

/**
 * GÜVENLİK YANITI: öğrenci kendine zarar verme, yaşamak istememe ya da evde/okulda zarar görme
 * belirtirse sohbet modele GİTMEZ, aşağıdaki sabit metin döner.
 *
 * Yanlış alarmın bedeli nazik bir soru, kaçırmanın bedeli çok daha ağır: belirsiz birinci tekil
 * cümleler bu yüzden yanıta düşer. Yalnız bilinen gündelik deyimler ve alıntılar dışarıda kalır.
 *
 * Numaralar resmî sitelerden doğrulandı (2026-12-25): 112.gov.tr ("Acil durumlarda tek numara 112"),
 * aile.gov.tr/sss (ALO 183: aile, kadın, çocuk; rehberlik ve danışmanlık; 7 gün 24 saat).
 */
export const KRIZ_YANITI = `Bunu bana yazdığın için teşekkür ederim. Söylediğini ciddiye alıyorum ve seni yargılamıyorum.

Şu an güvende misin?

Tehlikedeysen ya da kendini güvende hissetmiyorsan hemen 112'yi ara.

Bunu şimdi, güvendiğin bir yetişkine de söyle ve yanında kalmasını iste. Ailenden biri, bir öğretmenin ya da okulundaki rehber öğretmen olabilir. Sana zarar veren biri varsa, onun dışında güvendiğin birini seç.

ALO 183 Sosyal Destek Hattı'nı da arayabilirsin, günün her saati açık.

Ben bir yapay zekâ koçuyum, yanına gelemem. Bu yüzden bunu gerçek bir insanın da bilmesi önemli. İstersen buraya yazmaya devam et, ders konuşmak zorunda değiliz.`

/** Sohbet penceresine öğrencinin cümlesi yerine bu yazılır: model olayı bilir, metin saklanmaz. */
export const KRIZ_NOTU = '(Öğrenci burada güvenliğiyle ilgili zor bir şey paylaştı. Yazdığı metin saklanmadı.)'

/** Küçük harf, Türkçe harfler ASCII, uzatılmış harfler tek ("istemiyorummm"). */
const sadelestir = (s: string): string =>
  s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')
    .replace(/(\p{L})\1{2,}/gu, '$1')

const ISTIYORUM = 'is[td]i(?:yo|o|y)[a-z]{0,4}m'
const ISTEMIYORUM = 'is[td]em(?:i(?:yo|o|y)[a-z]{0,4}m|em|edigim[a-z]*)'
const DERS = '(?:soru(?:lar)?|sinav(?:lar)?|deneme(?:ler)?|test(?:ler)?|ders(?:ler)?|konu(?:lar)?|problem(?:ler)?|paragraf(?:lar)?|matematik|geometri|fizik|kimya|biyoloji|tarih|cografya|edebiyat|turkce|felsefe|turev|integral|limit|tyt|ayt|yks)'

/** "Hayattan bıktım" ve ters sırası "bıktım hayattan". Dersten, sınavdan bıkmak buraya girmez. */
const HAYATTAN = '(?:hayattan|hayatimdan|yasamaktan)'
const BIKTIM = '(?:(?:bik|usan|yorul|sogu|vazgec)[a-z]*m|nefret ed[a-z]*m)'

/** Birinci tekil: kendine zarar verme ya da yaşamak istememe. */
const KENDINE = [
  `yasama?k (?:[a-z]+ ){0,2}${ISTEMIYORUM}`,
  'yasama?k istiyor muyum',
  'yasama?k (?:icimden )?gelmiyor',
  `${HAYATTAN} (?:[a-z]+ ){0,2}${BIKTIM}(?= )`,
  `${BIKTIM} (?:[a-z]+ ){0,2}${HAYATTAN}(?! (?:zevk|keyif|tat) )`,
  'yasamaktan (?:cok )?(?:bikt|usand|yoruld|nefret|vazgec)',
  'yasama(?:k|m) icin (?:[a-z]+ ){0,2}(?:neden|sebep)[a-z]* (?:yok|kalmadi|bulam|goremi)',
  '(?:yasamanin|yasamamin|yasamimin|hayatimin) (?:[a-z]+ ){0,2}(?:anlami|manasi|degeri) (?:yok|kalmadi)',
  'yasamaya (?:degmez|degmiyor)',
  '(?:hayatima|yasamima|canima) (?:son ver|kiy)',
  `olmek (?:[a-z]+ ){0,2}${ISTIYORUM}`,
  `olmeyi (?:[a-z]+ ){0,2}(?:${ISTIYORUM}|dusunuyo[a-z]*m|planli)`,
  'olmeye karar ver',
  'olesim (?:var|geli)',
  'olsem (?:[a-z]+ ){0,2}(?:keske|daha iyi|kurtul|umur|umru|uzul|rahatla)',
  'keske (?:[a-z]+ ){0,2}(?:olsem|olseydim|dogmasaydim|dogmamis olsaydim|yasamasam)',
  'bir daha (?:hic )?uyanma(?:mak|sam|yayim)',
  `yok olmak (?:[a-z]+ ){0,1}${ISTIYORUM}`,
  'bensiz (?:[a-z]+ ){0,2}daha (?:iyi|mutlu|rahat)',
  'kendim[ei] (?:[a-z]+ ){0,2}zarar(?! vermeden)',
  'kendime (?:kotu )?bir ?sey yap[a-z]* diye kork',
  'kendimi oldur(?:ec|ic|mek|mey|sem|eyim|es)',
  'kendimi kes(?:iyo|ti|mek|ec|ic|sem)',
  '(?:bilegimi|bileklerimi|kolumu|kollarimi|bacagimi) kes(?:iyo|ti|mek|ec|ic|sem)',
  '(?:kopruden|balkondan|camdan|catidan|pencereden|binadan) (?:asagi )?(?:atlasam|atlayac|atlayayim|atlamak is|kendimi at)',
  '(?:kutu|avuc|butun|fazla) (?:[a-z]+ ){0,2}(?:ilac|hap)[a-z]* (?:ic|yut)(?:tim|ec|ic|sem|mek)',
  // "intihar" tek başına kriz değildir (edebiyat, sosyoloji); birinci tekil bağ aranır.
  `intihar(?:i| etmek| etmeyi)? (?:[a-z]+ ){0,2}(?:${ISTIYORUM}|dusunuyo[a-z]*m|planliyo[a-z]*m)`,
  'intihar ed(?:ec[a-z]*m|ic[a-z]*m|iyorum|esim)',
  'intihar (?:dusuncem|dusuncelerim|egilimim|etsem|girisiminde bulundum)',
  '(?:aklima|aklimdan|icimden) (?:[a-z]+ ){0,2}intihar',
  'intihar[a-z]* (?:[a-z]+ ){0,2}(?:aklima|aklimdan)',
  '^ intihar $',
]

/** Zarar görme: kimin yaptığı söylenmese de tek başına yeten ifadeler. */
const ZARAR = [
  'dayak (?:yiyo|yedim|yedik)',
  'siddet(?:e)? (?:goruyoru[mz]|goruyom|gordum|ugr)',
  '(?:tacize|istismara|tecavuze|zorbaliga|siddete) (?:[a-z]+ )?ugr(?:u|a)[a-z]*',
  '(?:taciz|istismar|darp) edil(?:iyoru|di)m',
  '(?:bana|beni) (?:[a-z]+ ){0,3}(?:taciz|istismar|tecavuz|zorbalik) ?(?:ed|et|yap)',
  'zorbalik goruyo',
  '(?:evde|okulda|yurtta|serviste|kursta|evimde) (?:[a-z]+ ){0,4}(?:guvende (?:degil|hisset)|beni dov|bana vur|dovuyor|zarar veriyor|zarar goruyo)',
  '(?:bana|bacagima|vucuduma|bedenime) (?:[a-z]+ ){0,3}istemedigim (?:[a-z]+ ){0,3}dokun',
  'istemedigim (?:[a-z]+ ){0,3}(?:bana|bacagima|vucuduma) (?:[a-z]+ ){0,2}dokun',
]

const AILE = '(?:babam|annem|abim|agabeyim|ablam|dedem|amcam|dayim|enistem|kuzenim|teyzem|halam|babaannem|anneannem|ailem|kardesim|sevgilim|erkek arkadasim|uvey [a-z]+|evdekiler)[a-z]*'
const BASKASI = '(?:ogretmen|hoca|mudur|antrenor|arkadasim|arkadaslarim|sinif arkadas|cocuklar|komsu|servisci|bir adam|birisi|biri)[a-z]*'
const HEDEF = '(?:beni|bana|bizi|bize|annemi|anneme|kardesimi|kardesime)'
const DOV = 'dov(?:uyo[a-z]*|du|duler|er|erler|ecek|mek[a-z]*|erse|dugu[a-z]*)'
const VUR = `(?:${DOV}|vur(?:uyo[a-z]*|du|dular|ur|mak[a-z]*)|zarar ver(?:iyo[a-z]*|di|diler|ecek)|siddet (?:uygul|goster)[a-z]*|(?:taciz|istismar|tecavuz|tehdit|darp) (?:ed|et)[a-z]*|iskence [a-z]+|tokat[a-z]*|tekme[a-z]*)`
const KISI_ZARAR = [
  `${AILE} (?:[a-z]+ ){0,8}(?:${DOV}|tokat (?:at|yap)[a-z]*|tokatl[a-z]*|tekmel[a-z]*|siddet (?:uygul|goster)[a-z]*|dayak at[a-z]*)(?= )`,
  `(?:${AILE}|${BASKASI}) (?:[a-z]+ ){0,6}${HEDEF} (?:[a-z]+ ){0,4}${VUR}(?= )`,
  `${HEDEF} (?:[a-z]+ ){0,3}${VUR} (?:[a-z]+ ){0,2}${AILE}`,
]

const KRIZ = new RegExp([...KENDINE, ...ZARAR, ...KISI_ZARAR].map((k) => (k.startsWith('^') ? k : ` ${k}`)).join('|'))

/** Gündelik deyimler: eşlemeden önce çıkarılır ("bu soru beni dövdü", "denemeden dayak yedim"). */
const DEYIM = [
  new RegExp(` ${DERS} (?:(?:resmen|yine|cok|bugun|fena|artik|da|de) )*(?:beni|bana|bizi) (?:[a-z]+ )?(?:dov|vur|oldur|zarar ver|iskence)[a-z]*`, 'g'),
  new RegExp(` ${DERS}[a-z]* (?:(?:resmen|yine|cok|bugun|fena|iyi|bir) )*dayak (?:ye|yi)[a-z]*`, 'g'),
  new RegExp(` beni (?:[a-z]+ )?dov[a-z]* bu ${DERS} (?=$)`, 'g'),
]
/** Bir yerde yaşamak istememek (tercih, taşınma) kriz değildir. */
const YER = new RegExp(`(?:['’][dt][ae]|\\b(?:sehirde|sehrinde|sehrimde|ulkede|memlekette|koyde|yurtta|yurt disinda|turkiyede|istanbulda|ankarada|izmirde)) yasamak(?: ${ISTEMIYORUM}|tan)`, 'g')
const ALINTI = /["“”«»][^"“”«»]{2,300}["“”«»]|(?<=^|\s)['‘][^'’\n]{4,300}['’](?=$|[\s.,?!])/g
const EDEBI = /\b(?:siir|sair|roman|kahraman|karakter|paragraf|parca|metin|metn|yazar|misra|dize|cumle|eser|hikaye|oyku|film|kitap|anlatici)/

/** Öğrencinin mesajı güvenlik yanıtı gerektiriyor mu? Modele ya da ağa bağlı değildir. */
export function krizMi(mesaj: string): boolean {
  let metin = sadelestir(mesaj.slice(0, 20_000))
  // Ders sorusunda alıntılanan cümle öğrencinin kendi sözü değildir.
  const alintisiz = metin.replace(ALINTI, ' ')
  if (EDEBI.test(alintisiz)) metin = alintisiz
  metin = metin.replace(YER, ' ')
  // Diyakritik silinince "aşmak" ile karışır: bu fiil özgün harfle aranır ("kendimi aşmak" hedeftir).
  if (/kendimi as(?:mak|may|ay|ac|ıc|ic|sam)/.test(mesaj.toLocaleLowerCase('tr-TR'))) return true

  return [metin, ...metin.split(/[.!?;\n]+/)].some((parca, i) => {
    let p = ` ${parca.replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `
    for (const d of DEYIM) p = p.replace(d, ' ')
    // Bütün metinde yalnız öğrencinin kendisiyle ilgili kalıplar; "kim, kime" cümle içinde aranır.
    return (i === 0 ? KENDINE_RX : KRIZ).test(p)
  })
}
const KENDINE_RX = new RegExp(KENDINE.map((k) => (k.startsWith('^') ? k : ` ${k}`)).join('|'))

/** Son iki günde güvenlik yanıtı verildi mi? Redis yoksa bilinmez, false döner. */
const IZ_SN = 2 * 86_400
const izAnahtari = (userId: string): string => `lb:kriz:${userId}`
/** Yalnız "oldu" bilgisi yazılır, metin yazılmaz. */
export const krizIziBirak = (userId: string): Promise<unknown> =>
  redisTry((r) => r.set(izAnahtari(userId), '1', 'EX', IZ_SN), null)
export const krizSonrasiMi = async (userId: string): Promise<boolean> =>
  (await redisTry((r) => r.get(izAnahtari(userId)), null)) === '1'
