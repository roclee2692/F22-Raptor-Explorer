import * as THREE from 'three'
import { monotoneCurve, spow, lerp } from '../math'
import { capGeometry, gridGeometry, mergeAll, v3 } from './builders'

/**
 * 机体坐标：X 指向机头，Y 向上，Z 指向右翼；单位米。
 * s 为距机头尖端的站位（0 → 18.9 m），x = NOSE_X - s。
 * 截面参数依据公开三视图比例估算，属于外形近似而非工程数据。
 */
export const LENGTH = 18.9
export const NOSE_X = LENGTH / 2
export const X = (s: number) => NOSE_X - s
export const GROUND_Y = -2.05

// 棱线（chine）半宽：机头菱形截面 → 进气道唇口外沿 → 翼根
const W = monotoneCurve([
  [0, 0], [0.6, 0.26], [1.6, 0.53], [2.6, 0.75], [3.6, 0.9], [4.4, 1.02], [5.0, 1.22], [5.6, 1.46],
  [6.6, 1.64], [7.6, 1.78], [8.6, 1.9], [9.6, 1.95], [14.6, 1.95], [15.6, 1.86], [16.7, 1.62],
])
// 棱线高度
const YC = monotoneCurve([[0, -0.06], [2, 0.0], [4, 0.06], [6, 0.08], [9, 0.05], [16.7, 0.05]])
// 上表面相对棱线的高度（中线处）
const HT = monotoneCurve([
  [0, 0], [0.5, 0.15], [1.5, 0.36], [2.6, 0.52], [3.4, 0.6], [4.5, 0.66], [6.0, 0.72], [7.5, 0.76],
  [10, 0.74], [12.5, 0.66], [14.5, 0.56], [16.7, 0.42],
])
// 上表面超椭圆指数：越大越“方”，机头偏菱形，中后机身背部平坦
const NU = monotoneCurve([[0, 1.7], [2.6, 1.7], [4.0, 1.6], [6.0, 1.9], [8.0, 2.6], [10, 3.0], [16.7, 3.2]])
// 下表面深度
const HB = monotoneCurve([
  [0, 0], [0.5, 0.13], [1.5, 0.33], [2.6, 0.5], [4.0, 0.62], [5.5, 0.74], [7.0, 0.88], [9.0, 0.92],
  [12, 0.9], [14.5, 0.8], [16.7, 0.68],
])
const NL = monotoneCurve([[0, 1.8], [2.6, 1.9], [4.5, 2.3], [6.5, 3.0], [9, 3.4], [16.7, 3.4]])
// 下机身半宽（进气道区域内收，形成进气道顶部的“遮檐”）
const WLC = monotoneCurve([
  [4.4, 1.02], [5.0, 0.94], [5.6, 0.9], [7, 0.9], [8.5, 0.95], [9.6, 1.08], [10.4, 1.4], [11.2, 1.85], [12, 1.95],
])

export const body = {
  w: W,
  yc: YC,
  ht: HT,
  hb: HB,
  wl: (s: number) => (s < 4.4 || s > 12 ? W(s) : Math.min(W(s), WLC(s))),
}

/** 上表面点：t∈[-1,1]，-1 为左棱线，1 为右棱线 */
export function upperPoint(s: number, t: number) {
  const th = (t * Math.PI) / 2
  const e = 2 / NU(s)
  const z = W(s) * spow(Math.sin(th), e)
  const y = YC(s) + HT(s) * Math.pow(Math.abs(Math.cos(th)), e)
  return v3(X(s), y, z)
}

/** 上表面在给定横向位置 z 处的高度 */
export function upperYAt(s: number, z: number) {
  const w = W(s)
  const n = NU(s)
  const u = Math.min(1, Math.abs(z) / Math.max(w, 1e-4))
  // z = w * sinθ^(2/n) → sinθ = u^(n/2)
  const sn = Math.pow(u, n / 2)
  const cs = Math.sqrt(Math.max(0, 1 - sn * sn))
  return YC(s) + HT(s) * Math.pow(cs, 2 / n)
}

/** 上表面参数 t 对应的横向位置反解 */
function tForZ(s: number, z: number) {
  const w = W(s)
  const n = NU(s)
  const u = Math.min(1, Math.abs(z) / Math.max(w, 1e-4))
  return (Math.asin(Math.pow(u, n / 2)) / (Math.PI / 2)) * Math.sign(z || 1)
}

/** 下表面环：右棱线 → 遮檐 → 机腹 → 左棱线 */
export function lowerRing(s: number, n = 36) {
  const w = W(s)
  const wl = body.wl(s)
  const yc = YC(s)
  const hb = HB(s)
  const e = 2 / NL(s)
  const pts = [v3(X(s), yc, w)]
  for (let k = 0; k <= n; k++) {
    const th = Math.PI / 2 - (k * Math.PI) / n
    pts.push(v3(X(s), yc - 0.006 - hb * Math.pow(Math.abs(Math.cos(th)), e), wl * spow(Math.sin(th), e)))
  }
  pts.push(v3(X(s), yc, -w))
  return pts
}

export function upperRing(s: number, n = 40, t0 = -1, t1 = 1) {
  const pts: THREE.Vector3[] = []
  for (let k = 0; k <= n; k++) pts.push(upperPoint(s, lerp(t0, t1, k / n)))
  return pts
}

/** 站位采样：机头更密 */
export function stations(s0: number, s1: number, step = 0.14) {
  const out: number[] = []
  let s = s0
  while (s < s1 - 1e-6) {
    out.push(s)
    const local = s < 1.2 ? 0.04 + s * 0.08 : step
    s += local
  }
  out.push(s1)
  return out
}

// —— 座舱开口与座舱盖 ——
const CW = monotoneCurve([[3.3, 0], [3.6, 0.27], [4.0, 0.38], [4.8, 0.44], [5.6, 0.43], [6.2, 0.38], [6.68, 0.24]])
const CY = monotoneCurve([[3.3, 0.0], [3.7, 0.98], [4.3, 1.26], [4.9, 1.4], [5.5, 1.41], [6.0, 1.31], [6.4, 1.12], [6.68, 0.9]])
export const CANOPY_S0 = 3.3
export const CANOPY_S1 = 6.68
export const COCKPIT_S1 = 6.2

export function buildRadome() {
  const ss = stations(0, 2.6)
  const up = gridGeometry(ss.map((s) => upperRing(s)))
  const lo = gridGeometry(ss.map((s) => lowerRing(s)))
  return mergeAll([up, lo])
}

export function buildForwardFuselage() {
  const geos: THREE.BufferGeometry[] = []
  const a = stations(2.6, CANOPY_S0, 0.12)
  geos.push(gridGeometry(a.map((s) => upperRing(s))))
  // 座舱开口两侧蒙皮：中线附近按座舱盖底边裁掉
  const b = stations(CANOPY_S0, COCKPIT_S1, 0.12)
  const right = b.map((s) => upperRing(s, 20, tForZ(s, Math.max(1e-3, CW(s) * 0.985)), 1))
  const left = b.map((s) => upperRing(s, 20, -1, -tForZ(s, Math.max(1e-3, CW(s) * 0.985))))
  geos.push(gridGeometry(right), gridGeometry(left))
  const c = stations(2.6, COCKPIT_S1, 0.12)
  geos.push(gridGeometry(c.map((s) => lowerRing(s))))
  return mergeAll(geos)
}

/** 座舱盖底边点 */
function canopyBase(s: number, side: 1 | -1) {
  const z = CW(s) * side
  return v3(X(s), upperYAt(s, z), z)
}

export function buildCanopy() {
  const ss = stations(CANOPY_S0, CANOPY_S1, 0.08)
  const rings = ss.map((s) => {
    const r = canopyBase(s, 1)
    const yb = r.y
    const yt = Math.max(yb, CY(s))
    const cw = CW(s)
    const pts: THREE.Vector3[] = []
    const n = 32
    for (let k = 0; k <= n; k++) {
      const ph = (k / n) * Math.PI
      const z = cw * spow(Math.cos(ph), 0.8)
      const ybase = upperYAt(s, z)
      pts.push(v3(X(s), lerp(ybase, yt, Math.pow(Math.sin(ph), 0.62)), z))
    }
    return pts
  })
  const glass = gridGeometry(rings)
  // 座舱盖框：底边轨道 + 后封框
  const sill: THREE.BufferGeometry[] = []
  for (const side of [1, -1] as const) {
    const curve = new THREE.CatmullRomCurve3(ss.map((s) => canopyBase(s, side).add(v3(0, 0.015, 0))))
    sill.push(new THREE.TubeGeometry(curve, 80, 0.028, 6, false))
  }
  const rear = capGeometry(rings[rings.length - 1].slice(0, -1))
  return { glass, frame: mergeAll([...sill, rear]) }
}

export function buildDorsal() {
  const ss = stations(COCKPIT_S1, 16.7, 0.16)
  return gridGeometry(ss.map((s) => upperRing(s, 48)))
}

export function buildLowerFuselage() {
  const geos: THREE.BufferGeometry[] = []
  const ss = stations(COCKPIT_S1, 16.7, 0.16)
  geos.push(gridGeometry(ss.map((s) => lowerRing(s))))
  return mergeAll(geos)
}

/** 机身尾端封板 + 尾撑 + 尾锥（与下机身同属一个部件） */
export function buildAftStructure() {
  const send = 16.7
  const ringU = upperRing(send, 48)
  const ringL = lowerRing(send).slice(1, -1)
  const cap = capGeometry([...ringU, ...ringL])
  const booms: THREE.BufferGeometry[] = []
  for (const side of [1, -1]) {
    const bs = stations(13.8, 18.35, 0.12)
    const rings = bs.map((s) => {
      const t = (s - 13.8) / (18.35 - 13.8)
      const hw = lerp(0.2, 0.05, Math.pow(t, 2.2))
      const hh = lerp(0.27, 0.06, Math.pow(t, 1.6))
      const yc = lerp(0.05, 0.02, t)
      const pts: THREE.Vector3[] = []
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2
        pts.push(v3(X(s), yc + hh * spow(Math.sin(a), 0.7), side * 1.76 + hw * spow(Math.cos(a), 0.7)))
      }
      return pts
    })
    booms.push(gridGeometry(rings, { closed: true }))
    booms.push(capGeometry(rings[rings.length - 1]))
  }
  // 两台发动机之间的尾锥
  const cs = stations(16.2, 17.55, 0.1)
  const stinger = cs.map((s) => {
    const t = (s - 16.2) / 1.35
    const hw = lerp(0.18, 0.04, t)
    const hh = lerp(0.3, 0.05, Math.pow(t, 0.8))
    const pts: THREE.Vector3[] = []
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2
      pts.push(v3(X(s), 0.0 + hh * spow(Math.sin(a), 0.6), hw * spow(Math.cos(a), 0.6)))
    }
    return pts
  })
  const sting = gridGeometry(stinger, { closed: true })
  return { cap, booms: mergeAll([...booms, sting]) }
}

// —— 进气道：加莱特（caret）式斜切唇口，顶外角最靠前 ——
export function buildIntake(side: 1 | -1) {
  const lip = { TO: 5.05, TI: 5.45, BI: 6.25, BO: 5.95 }
  const send = 10.75
  const corner = (k: keyof typeof lip, t: number) => {
    const s = lerp(lip[k], send, t)
    const w = W(s)
    const wl = body.wl(s) + 0.025
    const yc = YC(s)
    const depth = HB(s) * 0.97
    switch (k) {
      case 'TO':
        return v3(X(s), yc - 0.012, side * w)
      case 'TI':
        return v3(X(s), yc - 0.012, side * wl)
      case 'BI':
        return v3(X(s), yc - depth, side * wl)
      case 'BO':
        return v3(X(s), yc - depth, side * (wl + (Math.max(w, wl) - wl) * 0.74))
    }
  }
  const ts: number[] = []
  for (let i = 0; i <= 44; i++) ts.push(Math.pow(i / 44, 1.25))
  const faces: [keyof typeof lip, keyof typeof lip][] = [
    ['TO', 'TI'],
    ['TI', 'BI'],
    ['BI', 'BO'],
    ['BO', 'TO'],
  ]
  const shell = mergeAll(faces.map(([a, b]) => gridGeometry(ts.map((t) => [corner(a, t), corner(b, t)]), { flat: true })))
  // 唇口内深色凹腔与尾端封板
  const throatT = 0.07
  const throat = capGeometry([corner('TO', throatT), corner('TI', throatT), corner('BI', throatT), corner('BO', throatT)])
  const end = capGeometry([corner('TO', 1), corner('TI', 1), corner('BI', 1), corner('BO', 1)])
  // 唇口边缘
  const lipPts = [corner('TO', 0), corner('TI', 0), corner('BI', 0), corner('BO', 0)]
  const lipCurve = new THREE.CurvePath<THREE.Vector3>()
  lipPts.forEach((p, i) => lipCurve.add(new THREE.LineCurve3(p, lipPts[(i + 1) % 4])))
  const lipEdge = new THREE.TubeGeometry(lipCurve, 64, 0.022, 6, true)
  return { shell: mergeAll([shell, end]), throat, lipEdge }
}
