/** Tek sohbet mesajının karakter sınırı: her karakter modele giden ve ödenen girdidir. */
export const MESAJ_SINIRI = 2000

export const mesajUzunlukHatasi = (mesaj: string): { error: string; message: string } | null =>
  mesaj.length <= MESAJ_SINIRI
    ? null
    : { error: 'mesaj_uzun', message: 'Mesajın çok uzun. En fazla 2.000 karakter yazabilirsin, kısaltıp yeniden gönder.' }
