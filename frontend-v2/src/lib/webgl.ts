let sonuc: boolean | null = null
let kart: string | undefined
/** Ekran kartının adı (tarayıcı söylüyorsa); oyunun görüntü kademesi buna bakar. */
export function ekranKarti(): string | undefined { webglVarMi(); return kart }
/** Tarayıcı 3B çizebiliyor mu? Bir kez denenir (her deneme yeni bir WebGL bağlamı harcar). */
export function webglVarMi(): boolean {
  if (sonuc !== null) return sonuc
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl')
    sonuc = !!gl
    const g = gl as WebGLRenderingContext | null, bilgi = g?.getExtension('WEBGL_debug_renderer_info')
    const ad: unknown = g?.getParameter(bilgi ? bilgi.UNMASKED_RENDERER_WEBGL : g.RENDERER)
    if (typeof ad === 'string') kart = ad
    ;(gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { sonuc = false }
  return sonuc
}
