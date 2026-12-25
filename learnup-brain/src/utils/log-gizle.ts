/** Kayda düz yazılmayacak alanlar: oturum anahtarı ve çerez. Kaydı okuyan herkes o oturuma girebilirdi. */
export const KAYIT_GIZLE = {
  paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers.apikey', 'res.headers["set-cookie"]'],
  censor: '[gizli]',
}
