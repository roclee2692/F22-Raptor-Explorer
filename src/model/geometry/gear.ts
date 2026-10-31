import * as THREE from 'three'
import { box, mergeAll, rod, v3 } from './builders'
import { X } from './body'

function wheel(cx: number, cy: number, cz: number, R: number, tube: number, width: number) {
  const tire = new THREE.TorusGeometry(R, tube, 14, 40)
  tire.scale(1, 1, width / (tube * 2))
  tire.translate(cx, cy, cz)
  const hub = new THREE.CylinderGeometry(R * 0.78, R * 0.78, width * 0.92, 28)
  hub.rotateX(Math.PI / 2)
  hub.translate(cx, cy, cz)
  const cap = new THREE.CylinderGeometry(R * 0.3, R * 0.3, width * 1.02, 16)
  cap.rotateX(Math.PI / 2)
  cap.translate(cx, cy, cz)
  return { tire, hub: mergeAll([hub, cap]) }
}

/** 前起落架：单轮、向前收起 */
export function buildNoseGear() {
  const x = X(4.35)
  const top = -0.52
  const wy = -1.72
  const strut = mergeAll([
    rod(v3(x, top, 0), v3(x, -1.22, 0), 0.075, 16),
    rod(v3(x, -0.95, 0), v3(x + 0.62, -0.56, 0), 0.035, 10), // 撑杆
    box(0.1, 0.12, 0.42, x - 0.04, -1.62, 0), // 叉臂
    rod(v3(x - 0.04, -1.62, -0.2), v3(x - 0.06, wy, -0.2), 0.03, 8),
    rod(v3(x - 0.04, -1.62, 0.2), v3(x - 0.06, wy, 0.2), 0.03, 8),
    box(0.16, 0.06, 0.06, x + 0.12, -0.6, 0), // 着陆灯座
  ])
  const oleo = mergeAll([rod(v3(x, -1.2, 0), v3(x, -1.6, 0), 0.055, 16), rod(v3(x - 0.06, wy, -0.24), v3(x - 0.06, wy, 0.24), 0.025, 8)])
  const w = wheel(x - 0.06, wy, 0, 0.24, 0.1, 0.24)
  const lamp = new THREE.CircleGeometry(0.035, 16)
  lamp.rotateY(Math.PI / 2)
  lamp.translate(x + 0.205, -0.6, 0)
  // 舱门：铰链在舱口两侧，放下时竖直
  const doorL = box(1.4, 0.2, 0.018, X(4.4), -0.68, -0.19)
  const doorR = box(1.4, 0.2, 0.018, X(4.4), -0.68, 0.19)
  return {
    pivot: v3(x, top, 0),
    strut,
    oleo,
    tire: w.tire,
    hub: w.hub,
    lamp,
    doorL,
    doorR,
    doorHingeL: v3(X(4.4), -0.58, -0.19),
    doorHingeR: v3(X(4.4), -0.58, 0.19),
  }
}

/** 主起落架：单轮、向内侧收起 */
export function buildMainGear(side: 1 | -1) {
  const x = X(10.9)
  const pz = side * 1.45
  const top = -0.3
  const wz = side * 1.62
  const wy = -1.59
  const strut = mergeAll([
    rod(v3(x, top, pz), v3(x, -1.2, side * 1.5), 0.09, 16),
    rod(v3(x, -0.8, side * 1.48), v3(x + 0.62, -0.3, side * 1.3), 0.04, 10), // 阻力撑杆
    rod(v3(x, -0.95, side * 1.49), v3(x, -0.32, side * 0.95), 0.035, 10), // 侧撑杆
    box(0.2, 0.16, 0.2, x, -1.5, side * 1.5),
    rod(v3(x, wy, side * 1.5), v3(x, wy, wz), 0.045, 10),
  ])
  const oleo = rod(v3(x, -1.18, side * 1.5), v3(x, -1.48, side * 1.5), 0.068, 16)
  const w = wheel(x, wy, wz, 0.33, 0.13, 0.29)
  const door = box(1.6, 0.55, 0.02, x, -0.52, side * 1.9)
  return {
    pivot: v3(x, top, pz),
    strut,
    oleo,
    tire: w.tire,
    hub: w.hub,
    door,
    doorHinge: v3(x, -0.25, side * 1.9),
  }
}
