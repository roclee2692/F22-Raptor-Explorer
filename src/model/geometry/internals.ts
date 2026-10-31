import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { deg } from '../math'
import { box, cylinderX, mergeAll, rod, v3 } from './builders'
import { X } from './body'

/** AN/APG-77 有源相控阵雷达（教学示意）：后倾的固定阵面 + 背部电子设备 */
export function buildRadar() {
  const xs = X(2.3)
  const tilt = deg(18)
  const face = new THREE.CircleGeometry(0.36, 64)
  face.scale(1, 0.82, 1)
  face.rotateY(Math.PI / 2)
  face.rotateZ(tilt)
  face.translate(xs, 0.0, 0)
  const rim = new THREE.TorusGeometry(0.36, 0.018, 8, 64)
  rim.scale(1, 0.82, 1)
  rim.rotateY(Math.PI / 2)
  rim.rotateZ(tilt)
  rim.translate(xs, 0.0, 0)
  const back = new THREE.CylinderGeometry(0.36, 0.36, 0.06, 48)
  back.scale(1, 1, 0.82)
  back.rotateZ(Math.PI / 2)
  back.rotateX(Math.PI / 2)
  back.rotateZ(tilt)
  back.translate(xs - 0.04, -0.01, 0)
  const electronics = mergeAll([
    box(0.3, 0.42, 0.5, xs - 0.3, -0.04, 0),
    box(0.22, 0.26, 0.34, xs - 0.55, -0.08, 0),
    rod(v3(xs - 0.1, -0.3, 0), v3(xs - 0.62, -0.32, 0), 0.04),
  ])
  return { face, rim, dark: mergeAll([back, electronics]) }
}

/** 座舱：座舱地板、仪表板、侧杆与 ACES II 弹射座椅（教学示意） */
export function buildCockpit() {
  const tub = mergeAll([
    box(2.3, 0.06, 0.72, X(4.95), 0.16, 0),
    box(1.5, 0.3, 0.12, X(5.1), 0.36, 0.34),
    box(1.5, 0.3, 0.12, X(5.1), 0.36, -0.34),
    box(0.05, 0.5, 0.72, X(6.15), 0.48, 0), // 后隔框
  ])
  const panel = box(0.2, 0.36, 0.7, X(3.98), 0.66, 0)
  panel.rotateZ(0)
  const coaming = box(0.36, 0.05, 0.62, X(3.95), 0.86, 0)
  const screens: THREE.BufferGeometry[] = []
  for (const [z, w, y] of [[-0.21, 0.17, 0.7], [0, 0.2, 0.68], [0.21, 0.17, 0.7], [0, 0.2, 0.52]] as const) {
    const p = new THREE.PlaneGeometry(w, w * 0.78)
    p.rotateY(-Math.PI / 2)
    p.translate(X(3.98) - 0.105, y, z)
    screens.push(p)
  }
  const hud = new THREE.PlaneGeometry(0.16, 0.14)
  hud.rotateY(-Math.PI / 2)
  hud.rotateZ(deg(-20))
  hud.translate(X(3.92), 0.97, 0)
  const seatX = X(5.25)
  const seat = mergeAll([
    box(0.46, 0.14, 0.48, seatX + 0.12, 0.34, 0),
    (() => {
      const b = box(0.12, 0.86, 0.5, 0, 0.43, 0)
      b.rotateZ(deg(16))
      b.translate(seatX - 0.14, 0.3, 0)
      return b
    })(),
    (() => {
      const h = box(0.16, 0.24, 0.36, 0, 0, 0)
      h.rotateZ(deg(16))
      h.translate(seatX - 0.4, 1.2, 0)
      return h
    })(),
    rod(v3(seatX + 0.2, 0.3, 0.33), v3(seatX - 0.4, 1.0, 0.33), 0.025),
    rod(v3(seatX + 0.2, 0.3, -0.33), v3(seatX - 0.4, 1.0, -0.33), 0.025),
    rod(v3(X(4.75), 0.42, 0.34), v3(X(4.75), 0.6, 0.34), 0.02), // 右侧杆
    box(0.1, 0.1, 0.06, X(4.75), 0.52, -0.34), // 左侧油门
  ])
  const handle = new THREE.TorusGeometry(0.06, 0.012, 6, 20)
  handle.rotateY(Math.PI / 2)
  handle.translate(seatX + 0.38, 0.38, 0)
  return { tub, panel: mergeAll([panel, coaming]), screens: mergeAll(screens), hud, seat, handle }
}

/** 单枚导弹：圆柱弹体 + 卵形头锥 + 弹翼/尾翼，沿 −X 方向 */
function missile(sNose: number, len: number, r: number, y: number, z: number, finSpan: number, midFins: boolean) {
  const xn = X(sNose)
  const noseLen = r * 4.2
  const bodyG = cylinderX(r, r, xn - noseLen, xn - len, y, z, 18)
  const nose = new THREE.ConeGeometry(r, noseLen, 18)
  nose.rotateZ(-Math.PI / 2)
  nose.translate(xn - noseLen / 2, y, z)
  const fins: THREE.BufferGeometry[] = []
  const finSet = (xc: number, chord: number, span: number) => {
    for (let k = 0; k < 4; k++) {
      const f = new THREE.BoxGeometry(chord, span, 0.006)
      f.translate(0, r + span / 2, 0)
      f.rotateX((k * Math.PI) / 2 + Math.PI / 4)
      f.translate(xc, y, z)
      fins.push(f)
    }
  }
  finSet(xn - len + 0.12, 0.2, finSpan)
  if (midFins) finSet(xn - len * 0.42, 0.26, finSpan * 0.55)
  const band = cylinderX(r * 1.01, r * 1.01, xn - noseLen - 0.1, xn - noseLen - 0.18, y, z, 18)
  return { body: mergeAll([bodyG, nose]), fins: mergeAll(fins), band }
}

/** 主武器舱：6 枚 AIM-120 + 弹射发射架 + 舱壁肋板 + 舱门 */
export function buildMainBay() {
  const s0 = 7.35
  const s1 = 11.45
  const hw = 0.74
  const slots: [number, number][] = [[-0.55, -0.48], [-0.33, -0.62], [-0.11, -0.48], [0.11, -0.62], [0.33, -0.48], [0.55, -0.62]]
  const bodies: THREE.BufferGeometry[] = []
  const fins: THREE.BufferGeometry[] = []
  const bands: THREE.BufferGeometry[] = []
  const rails: THREE.BufferGeometry[] = []
  slots.forEach(([z, y], i) => {
    const m = missile(s0 + 0.12 + (i % 2) * 0.12, 3.65, 0.089, y, z, 0.15, true)
    bodies.push(m.body)
    fins.push(m.fins)
    bands.push(m.band)
    rails.push(box(2.2, y > -0.55 ? 0.1 : 0.24, 0.07, X((s0 + s1) / 2), y + (y > -0.55 ? 0.14 : 0.21), z))
  })
  const walls = mergeAll([
    box(s1 - s0, 0.56, 0.025, X((s0 + s1) / 2), -0.6, hw),
    box(s1 - s0, 0.56, 0.025, X((s0 + s1) / 2), -0.6, -hw),
    box(0.025, 0.56, hw * 2, X(s0), -0.6, 0),
    box(0.025, 0.56, hw * 2, X(s1), -0.6, 0),
    ...[0.2, 0.4, 0.6, 0.8].map((t) => box(0.05, 0.05, hw * 2, X(s0 + (s1 - s0) * t), -0.32, 0)),
    box(s1 - s0, 0.05, 0.05, X((s0 + s1) / 2), -0.32, 0),
  ])
  const doors = mergeAll([
    box(s1 - s0, 0.02, hw - 0.005, X((s0 + s1) / 2), -0.9, hw / 2),
    box(s1 - s0, 0.02, hw - 0.005, X((s0 + s1) / 2), -0.9, -hw / 2),
  ])
  return { missiles: mergeAll(bodies), fins: mergeAll(fins), bands: mergeAll(bands), rails: mergeAll(rails), walls, doors }
}

/** 侧武器舱：1 枚 AIM-9 + 梯形伸出式发射架 */
export function buildSideBay(side: 1 | -1) {
  const z = side * 1.4
  const y = -0.6
  const m = missile(6.95, 2.95, 0.064, y, z, 0.2, false)
  // AIM-9X 前部小翼
  const canards: THREE.BufferGeometry[] = []
  for (let k = 0; k < 4; k++) {
    const f = new THREE.BoxGeometry(0.12, 0.08, 0.005)
    f.translate(0, 0.1, 0)
    f.rotateX((k * Math.PI) / 2 + Math.PI / 4)
    f.translate(X(7.55), y, z)
    canards.push(f)
  }
  const trapeze = mergeAll([
    box(1.4, 0.05, 0.06, X(8.3), y + 0.12, z),
    rod(v3(X(7.8), y + 0.14, z), v3(X(7.6), y + 0.42, z - side * 0.2), 0.022),
    rod(v3(X(8.8), y + 0.14, z), v3(X(9.0), y + 0.42, z - side * 0.2), 0.022),
  ])
  const well = mergeAll([
    box(2.6, 0.02, 0.36, X(8.2), y + 0.44, z - side * 0.08),
    box(0.02, 0.45, 0.36, X(6.9), y + 0.22, z - side * 0.08),
    box(0.02, 0.45, 0.36, X(9.5), y + 0.22, z - side * 0.08),
  ])
  return { body: m.body, fins: mergeAll([m.fins, ...canards]), band: m.band, rails: trapeze, walls: well }
}

/** M61A2 20mm 六管航炮 + 弹鼓 + 供弹槽 */
export function buildCannon() {
  const z = 1.26
  const y = 0.22
  const barrels: THREE.BufferGeometry[] = []
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    barrels.push(cylinderX(0.021, 0.021, X(9.9), X(8.0), y + Math.sin(a) * 0.055, z + Math.cos(a) * 0.055, 10))
  }
  const clamps = [8.2, 9.0].map((s) => cylinderX(0.09, 0.09, X(s), X(s) - 0.05, y, z, 18))
  const housing = mergeAll([cylinderX(0.1, 0.11, X(10.5), X(9.9), y, z, 20), box(0.3, 0.16, 0.16, X(10.65), y, z)])
  const drum = cylinderX(0.27, 0.27, X(11.15), X(9.9), 0.32, 0.92, 32)
  const drumCaps = [9.9, 11.15].map((s) => {
    const t = new THREE.TorusGeometry(0.27, 0.02, 6, 32)
    t.rotateY(Math.PI / 2)
    t.translate(X(s), 0.32, 0.92)
    return t
  })
  const chute = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([v3(X(10.3), 0.32, 1.19), v3(X(10.4), 0.3, 1.24), v3(X(10.45), y + 0.08, z)]),
    16,
    0.04,
    8,
  )
  return { barrels: mergeAll([...barrels, ...clamps]), housing: mergeAll([housing, ...drumCaps, chute]), drum }
}

/** 机身油箱（教学示意：实际油箱分布于机身与机翼多个舱段） */
export function buildFuelTank() {
  const main = new RoundedBoxGeometry(3.7, 0.86, 1.3, 4, 0.16)
  main.translate(X(8.75), 0.17, 0)
  const aft = new RoundedBoxGeometry(2.4, 0.34, 0.3, 3, 0.1)
  aft.translate(X(12.4), 0.3, 0)
  // 翼内油箱沿下反角放在翼盒中段，避开较薄的后缘
  const wy = 0.07 + (2.75 - 1.5) * Math.tan(deg(-3.25))
  const wingL = new RoundedBoxGeometry(1.9, 0.12, 1.4, 3, 0.05)
  wingL.translate(X(10.6), wy, 2.75)
  const wingR = wingL.clone()
  wingR.translate(0, 0, -5.5)
  return mergeAll([main, aft, wingL, wingR])
}
