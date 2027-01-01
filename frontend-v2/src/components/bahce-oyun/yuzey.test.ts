import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { ayakYuzeyi, dipBul, oturt, yuzeyKur } from './yuzey'

/** x yönünde %10 eğimli, 40 m'lik arazi. */
const egik = new THREE.Mesh(new THREE.PlaneGeometry(40, 40, 8, 8).rotateX(-Math.PI / 2))
{ const p = egik.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getX(i) * 0.1) }
const yuzey = yuzeyKur([{ ag: egik }])

describe('çizilen yüzey', () => {
  test('yükseklik ağın üçgenlerinden okunur, arazinin dışı yoktur', () => {
    expect(yuzey(3.3, -7.1)).toBeCloseTo(0.33, 5)
    expect(yuzey(25, 0)).toBeNull()
    expect(ayakYuzeyi(yuzey, 19.5, 0, 1)).toBeNull()
  })
  test('üst üste binen arazide görünen üstteki, atlanan yerde alttaki geçerlidir', () => {
    const ust = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2).translate(0, 5, 0))
    const y = yuzeyKur([{ ag: egik }, { ag: ust, atla: (x) => x < 0 }])
    expect(y(2, 2)).toBeCloseTo(5, 5)
    expect(y(-2, 2)).toBeCloseTo(-0.2, 5)
  })
  test('pivotu ortada olan gövdenin dibi bulunur', () => {
    const d = dipBul([{ g: new THREE.CylinderGeometry(0.5, 0.5, 4), m: new THREE.MeshBasicMaterial({ name: 'Bark_x' }), lm: new THREE.Matrix4() }])
    expect(d.y).toBeCloseTo(-2, 5)
    expect(d.r).toBeCloseTo(0.5, 5)
  })
  test('havadaki nesne eğimde bütün dibiyle yere iner, gömülü olan kalkmaz', () => {
    const kutu = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
    kutu.position.set(4, 3, 0); oturt(kutu, yuzey)
    expect(kutu.position.y - 0.5).toBeCloseTo(0.35 - 0.02, 5)
    kutu.position.y = -1; oturt(kutu, yuzey)
    expect(kutu.position.y).toBe(-1)
  })
})
