import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** 纹理世界尺寸：UV 以米为单位除以该值，保证不同部件上的面板线密度一致 */
export const TEX_TILE = 3.2

/**
 * 由若干“环”放样成曲面。rows[i][j]：i 沿长度方向，j 沿截面方向。
 * UV 用真实弧长（米）换算，蒙皮纹理在各部件上比例一致。
 */
export function gridGeometry(rows: THREE.Vector3[][], opts: { closed?: boolean; flat?: boolean } = {}) {
  const nr = rows.length
  const nc = rows[0].length
  const pos = new Float32Array(nr * nc * 3)
  const uv = new Float32Array(nr * nc * 2)
  const along = new Array(nc).fill(0)
  for (let i = 0; i < nr; i++) {
    let around = 0
    for (let j = 0; j < nc; j++) {
      const p = rows[i][j]
      const k = i * nc + j
      pos[k * 3] = p.x
      pos[k * 3 + 1] = p.y
      pos[k * 3 + 2] = p.z
      if (j > 0) around += p.distanceTo(rows[i][j - 1])
      if (i > 0) along[j] += p.distanceTo(rows[i - 1][j])
      uv[k * 2] = along[j] / TEX_TILE
      uv[k * 2 + 1] = around / TEX_TILE
    }
  }
  const idx: number[] = []
  const cols = opts.closed ? nc : nc - 1
  for (let i = 0; i < nr - 1; i++) {
    for (let j = 0; j < cols; j++) {
      const j2 = (j + 1) % nc
      const a = i * nc + j
      const b = i * nc + j2
      const c = (i + 1) * nc + j
      const d = (i + 1) * nc + j2
      idx.push(a, c, b, b, c, d)
    }
  }
  let g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  if (opts.flat) g = g.toNonIndexed()
  g.computeVertexNormals()
  return g
}

/** 以质心为中心的扇形封口 */
export function capGeometry(ring: THREE.Vector3[]) {
  const c = new THREE.Vector3()
  ring.forEach((p) => c.add(p))
  c.multiplyScalar(1 / ring.length)
  const pos: number[] = []
  const uv: number[] = []
  for (let j = 0; j < ring.length; j++) {
    const a = ring[j]
    const b = ring[(j + 1) % ring.length]
    pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z)
    uv.push(0.5, 0.5, a.z / TEX_TILE, a.y / TEX_TILE, b.z / TEX_TILE, b.y / TEX_TILE)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

/** 合并几何体：先各自算好法线再转非索引，保留部件之间的折痕 */
export function mergeAll(geos: THREE.BufferGeometry[]) {
  const list = geos.map((g) => {
    let x = g.index ? g.toNonIndexed() : g
    if (!x.getAttribute('normal')) x.computeVertexNormals()
    if (!x.getAttribute('uv')) {
      x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.getAttribute('position').count * 2), 2))
    }
    for (const name of Object.keys(x.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') x.deleteAttribute(name)
    }
    x = x.clone()
    x.morphAttributes = {}
    return x
  })
  const merged = mergeGeometries(list, false)
  if (!merged) throw new Error('几何体合并失败')
  return merged
}

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** 沿 X 轴（机身纵轴）的圆柱/圆台：x0 处半径 r1，x1 处半径 r2 */
export function cylinderX(r1: number, r2: number, x0: number, x1: number, y: number, z: number, seg = 24) {
  const len = Math.abs(x1 - x0)
  const [rHi, rLo] = x1 >= x0 ? [r2, r1] : [r1, r2]
  const g = new THREE.CylinderGeometry(rHi, rLo, len, seg, 1, false)
  g.rotateZ(-Math.PI / 2) // 圆柱 +Y 端 → +X
  g.translate((x0 + x1) / 2, y, z)
  return g
}

/** 两点之间的圆管 */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 12) {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  g.applyQuaternion(q)
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return g
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}
