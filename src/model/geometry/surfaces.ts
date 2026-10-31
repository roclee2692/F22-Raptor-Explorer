import * as THREE from 'three'
import { deg, lerp } from '../math'
import { TEX_TILE, gridGeometry, mergeAll, v3 } from './builders'
import { X } from './body'

/**
 * 升力面（机翼 / 垂尾 / 平尾）的平面形状。
 * s：站位，d：从翼根量起的展向距离，t：厚度方向偏移。map 负责安装角、上反/外倾。
 */
export interface Planform {
  rootLE: number
  rootChord: number
  span: number
  tanLE: number
  /** 后缘前掠的正切：后缘站位 = rootLE + rootChord − d·tanTE */
  tanTE: number
  trRoot: number
  trTip: number
  map: (s: number, d: number, t: number) => THREE.Vector3
}

/** NACA 4 位对称翼型半厚度分布（单位厚度比） */
const naca = (c: number) =>
  5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c)

function point(pf: Planform, u: number, c: number, side: 1 | -1) {
  const d = u * pf.span
  const le = pf.rootLE + d * pf.tanLE
  const te = pf.rootLE + pf.rootChord - d * pf.tanTE
  const chord = te - le
  const s = le + chord * c
  const tr = lerp(pf.trRoot, pf.trTip, u)
  const t = naca(Math.min(1, Math.max(0, c))) * tr * chord * side
  return { p: pf.map(s, d, t), s, d }
}

/**
 * 翼面局部实体：u（展向）∈[u0,u1]，c（弦向）∈[c0,c1]。
 * 上下表面 + 四周封边分别生成后合并，舵面与主翼之间保留真实的折痕和缝隙。
 */
export function surfaceSolid(pf: Planform, u0: number, u1: number, c0: number, c1: number, nu = 18, nc = 18) {
  const us: number[] = []
  const cs: number[] = []
  for (let i = 0; i <= nu; i++) us.push(lerp(u0, u1, i / nu))
  for (let j = 0; j <= nc; j++) cs.push(lerp(c0, c1, (1 - Math.cos((j / nc) * Math.PI)) / 2))
  const grid = (side: 1 | -1) => us.map((u) => cs.map((c) => point(pf, u, c, side).p))
  const upper = grid(1)
  const lower = grid(-1)
  const planUV = (g: THREE.BufferGeometry, side: 1 | -1) => {
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    let k = 0
    for (const u of us)
      for (const c of cs) {
        const q = point(pf, u, c, side)
        uv.setXY(k++, q.s / TEX_TILE, q.d / TEX_TILE)
      }
    return g
  }
  const geos = [planUV(gridGeometry(upper), 1), planUV(gridGeometry(lower), -1)]
  const last = us.length - 1
  const lastC = cs.length - 1
  geos.push(gridGeometry(us.map((_, i) => [upper[i][0], lower[i][0]])))
  geos.push(gridGeometry(us.map((_, i) => [upper[i][lastC], lower[i][lastC]])))
  geos.push(gridGeometry(cs.map((_, j) => [upper[0][j], lower[0][j]])))
  geos.push(gridGeometry(cs.map((_, j) => [upper[last][j], lower[last][j]])))
  return mergeAll(geos)
}

const GAP = 0.004

// —— 主翼：前缘后掠 42°，后缘前掠 17°，下反 3.25°（公开资料） ——
export function wingPlanform(side: 1 | -1): Planform {
  const zRoot = 1.5
  const dih = Math.tan(deg(-3.25))
  return {
    rootLE: 7.2,
    rootChord: 7.74,
    span: 5.28,
    tanLE: Math.tan(deg(42)),
    tanTE: Math.tan(deg(17)),
    trRoot: 0.059,
    trTip: 0.043,
    map: (s, d, t) => v3(X(s), 0.07 + d * dih + t, side * (zRoot + d)),
  }
}

export const WING_LEF = { u0: 0.1, u1: 1, c0: 0, c1: 0.14 }
export const WING_FLAPERON = { u0: 0.09, u1: 0.515, c0: 0.8, c1: 1 }
export const WING_AILERON = { u0: 0.535, u1: 0.94, c0: 0.8, c1: 1 }

export function buildWing(side: 1 | -1) {
  const pf = wingPlanform(side)
  return mergeAll([
    surfaceSolid(pf, 0, 1, WING_LEF.c1 + GAP, WING_FLAPERON.c0 - GAP, 30, 22),
    surfaceSolid(pf, 0, WING_LEF.u0 - GAP, 0, WING_LEF.c1 + GAP, 3, 10),
    surfaceSolid(pf, 0, WING_FLAPERON.u0 - GAP, WING_FLAPERON.c0 - GAP, 1, 3, 6),
    surfaceSolid(pf, WING_FLAPERON.u1 + GAP, WING_AILERON.u0 - GAP, WING_FLAPERON.c0 - GAP, 1, 2, 6),
    surfaceSolid(pf, WING_AILERON.u1 + GAP, 1, WING_FLAPERON.c0 - GAP, 1, 2, 6),
  ])
}

export function buildLEF(side: 1 | -1) {
  const pf = wingPlanform(side)
  return surfaceSolid(pf, WING_LEF.u0, WING_LEF.u1, 0, WING_LEF.c1 - GAP, 26, 10)
}

export function buildTrailingEdge(side: 1 | -1) {
  const pf = wingPlanform(side)
  return mergeAll([
    surfaceSolid(pf, WING_FLAPERON.u0, WING_FLAPERON.u1, WING_FLAPERON.c0 + GAP, 1, 12, 8),
    surfaceSolid(pf, WING_AILERON.u0, WING_AILERON.u1, WING_AILERON.c0 + GAP, 1, 12, 8),
  ])
}

// —— 双垂尾：外倾 28°，前缘后掠约 22.9° ——
export function vtailPlanform(side: 1 | -1): Planform {
  const cant = deg(28)
  const up = v3(0, Math.cos(cant), side * Math.sin(cant))
  const nrm = v3(0, -Math.sin(cant), side * Math.cos(cant))
  const base = v3(0, 0.38, side * 1.6)
  return {
    rootLE: 12.75,
    rootChord: 3.62,
    span: 2.95,
    tanLE: Math.tan(deg(22.9)),
    tanTE: Math.tan(deg(22.9)),
    trRoot: 0.045,
    trTip: 0.035,
    map: (s, d, t) => v3(X(s), base.y + up.y * d + nrm.y * t, base.z + up.z * d + nrm.z * t),
  }
}

export function buildVTail(side: 1 | -1) {
  const pf = vtailPlanform(side)
  const fin = mergeAll([
    surfaceSolid(pf, 0, 1, 0, 0.7 - GAP, 20, 18),
    surfaceSolid(pf, 0, 0.08 - GAP, 0.7 - GAP, 1, 2, 6),
    surfaceSolid(pf, 0.82 + GAP, 1, 0.7 - GAP, 1, 3, 6),
  ])
  const rudder = surfaceSolid(pf, 0.08, 0.82, 0.7 + GAP, 1, 12, 8)
  return mergeAll([fin, rudder])
}

// —— 全动平尾：平面形状与主翼前后缘平行 ——
export function stabPlanform(side: 1 | -1): Planform {
  return {
    rootLE: 14.95,
    rootChord: 3.95,
    span: 2.6,
    tanLE: Math.tan(deg(42)),
    tanTE: Math.tan(deg(17)),
    trRoot: 0.042,
    trTip: 0.034,
    map: (s, d, t) => v3(X(s), 0.02 + t, side * (1.86 + d)),
  }
}

export function buildStab(side: 1 | -1) {
  const pf = stabPlanform(side)
  const surf = surfaceSolid(pf, 0, 1, 0, 1, 18, 20)
  // 枢轴整流罩
  const pivot = new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14)
  pivot.rotateX(Math.PI / 2)
  pivot.translate(X(16.6), 0.02, side * 1.86)
  return mergeAll([surf, pivot])
}
