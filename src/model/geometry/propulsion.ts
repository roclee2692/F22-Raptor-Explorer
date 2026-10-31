import * as THREE from 'three'
import { lerp, spow } from '../math'
import { box, capGeometry, cylinderX, gridGeometry, mergeAll, rod, v3 } from './builders'
import { X } from './body'

export const ENGINE = { z: 0.72, y: -0.08, sFront: 10.9, sEnd: 16.4 }

/** 沿机身轴线的回转体：profile 为 [半径, 距尾端距离]，x0 为尾端 x */
function latheX(profile: [number, number][], x0: number, y: number, z: number, seg = 48) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, h]) => new THREE.Vector2(r, h)),
    seg,
  )
  g.rotateZ(-Math.PI / 2)
  g.translate(x0, y, z)
  return g
}

/** F119 发动机教学示意：风扇、压气机、燃烧室、涡轮、加力段的外廓分段 */
export function buildEngine(side: 1 | -1) {
  const { y, sFront, sEnd } = ENGINE
  const z = side * ENGINE.z
  const x0 = X(sEnd)
  const L = sEnd - sFront
  const ab = latheX(
    [[0.44, 0], [0.47, 0.06], [0.5, 0.35], [0.515, 1.6], [0.5, 2.05], [0.49, 2.1]],
    x0, y, z,
  )
  const core = latheX(
    [[0.49, 2.1], [0.53, 2.45], [0.545, 2.85], [0.53, 3.25], [0.5, 3.55], [0.5, 3.9], [0.53, 4.25],
      [0.565, 4.55], [0.575, 5.2], [0.56, L - 0.02], [0.53, L]],
    x0, y, z,
  )
  const flanges: THREE.BufferGeometry[] = []
  for (const [h, r] of [[0.35, 0.505], [1.2, 0.522], [2.1, 0.5], [2.85, 0.55], [3.9, 0.507], [4.55, 0.572], [5.2, 0.582]] as const) {
    const t = new THREE.TorusGeometry(r, 0.016, 6, 48)
    t.rotateY(Math.PI / 2)
    t.translate(x0 + h, y, z)
    flanges.push(t)
  }
  // 风扇：轮毂锥 + 22 片带扭转的叶片
  const fx = x0 + L - 0.08
  const spinner = new THREE.ConeGeometry(0.17, 0.38, 24)
  spinner.rotateZ(-Math.PI / 2)
  spinner.translate(fx + 0.1, y, z)
  const blades: THREE.BufferGeometry[] = []
  for (let i = 0; i < 22; i++) {
    const b = new THREE.BoxGeometry(0.12, 0.36, 0.012)
    b.translate(0, 0.35, 0)
    b.rotateY(0.6)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (i / 22) * Math.PI * 2)
    b.applyQuaternion(q)
    b.translate(fx, y, z)
    blades.push(b)
  }
  const hub = cylinderX(0.17, 0.17, fx - 0.25, fx, y, z, 24)
  // 附件机匣与管路
  const gearbox = box(0.95, 0.2, 0.42, x0 + 3.8, y - 0.6, z)
  const pipes: THREE.BufferGeometry[] = []
  for (const a of [0.6, 2.2, 3.6]) {
    const pz = Math.cos(a) * 0.56
    const py = Math.sin(a) * 0.56
    pipes.push(rod(v3(x0 + 2.3, y + py, z + pz * side), v3(x0 + 5.0, y + py * 1.03, z + pz * side * 1.03), 0.018, 8))
  }
  // 加力段尾部：火焰稳定器环与深色内腔
  const holder = new THREE.TorusGeometry(0.28, 0.02, 6, 36)
  holder.rotateY(Math.PI / 2)
  holder.translate(x0 + 0.25, y, z)
  const tail = new THREE.CircleGeometry(0.44, 36)
  tail.rotateY(-Math.PI / 2)
  tail.translate(x0 + 0.2, y, z)
  return {
    hot: ab,
    casing: core,
    dark: mergeAll([...flanges, gearbox, spinner, hub, holder]),
    blades: mergeAll(blades),
    pipes: mergeAll(pipes),
    cavity: tail,
  }
}

/** 二元矢量喷管：圆转方过渡段 + 上下调节片（锯齿后缘）+ 侧壁 */
export function buildNozzle(side: 1 | -1) {
  const { y } = ENGINE
  const z = side * ENGINE.z
  const s0 = 16.25
  const s1 = 17.0
  const rings: THREE.Vector3[][] = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const s = lerp(s0, s1, t)
    const a = lerp(0.48, 0.58, t)
    const b = lerp(0.48, 0.37, t)
    const n = lerp(2, 7, t)
    const ring: THREE.Vector3[] = []
    for (let k = 0; k < 40; k++) {
      const ang = (k / 40) * Math.PI * 2
      ring.push(v3(X(s), y + b * spow(Math.sin(ang), 2 / n), z + a * spow(Math.cos(ang), 2 / n)))
    }
    rings.push(ring)
  }
  const duct = gridGeometry(rings, { closed: true })
  const inner = capGeometry(rings[rings.length - 1])

  // 调节片：Shape 平面 (aft, z) 挤出后映射为 (−x, 厚度 y, z)
  const flap = (sign: 1 | -1) => {
    const sh = new THREE.Shape()
    const hw = 0.6
    sh.moveTo(0, -hw)
    sh.lineTo(0, hw)
    const teeth = 4
    for (let k = 0; k <= teeth * 2; k++) {
      const zz = hw - (k / (teeth * 2)) * hw * 2
      sh.lineTo(k % 2 === 0 ? 0.82 : 0.98, zz)
    }
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false })
    g.translate(0, 0, -0.0225)
    g.applyMatrix4(new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1))
    g.rotateZ(sign * 0.12)
    g.translate(X(s1) + 0.02, y + sign * 0.36, z)
    return g
  }
  const wall = (sign: 1 | -1) => {
    const sh = new THREE.Shape()
    sh.moveTo(0, -0.39)
    sh.lineTo(0, 0.39)
    sh.lineTo(0.9, 0.27)
    sh.lineTo(0.9, -0.27)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false })
    g.translate(0, 0, -0.02)
    // (aft, y, 厚度) → (−x, y, z)
    g.applyMatrix4(new THREE.Matrix4().set(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1))
    g.translate(X(s1) + 0.02, y, z + sign * 0.6)
    return g
  }
  return {
    duct,
    plates: mergeAll([flap(1), flap(-1), wall(1), wall(-1)]),
    cavity: inner,
  }
}
