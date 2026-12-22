let sonuc: boolean | null = null
/** Tarayıcı 3B çizebiliyor mu? Bir kez denenir (her deneme yeni bir WebGL bağlamı harcar). */
export function webglVarMi(): boolean {
  if (sonuc !== null) return sonuc
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl')
    sonuc = !!gl
    ;(gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { sonuc = false }
  return sonuc
}
