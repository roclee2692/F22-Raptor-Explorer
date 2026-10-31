import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { easeInOutCubic } from '../model/math'
import { useStore, type ViewName } from '../store'
import { sceneRefs } from './explode'

const DIRS: Record<Exclude<ViewName, 'fit'>, THREE.Vector3> = {
  iso: new THREE.Vector3(0.62, 0.58, 1).normalize(),
  top: new THREE.Vector3(0, 1, 0.0015).normalize(),
  front: new THREE.Vector3(1, 0.06, 0).normalize(),
  left: new THREE.Vector3(0, 0.06, -1).normalize(),
  right: new THREE.Vector3(0, 0.06, 1).normalize(),
  back: new THREE.Vector3(-1, 0.1, 0).normalize(),
  bottom: new THREE.Vector3(0, -1, 0.0015).normalize(),
}

/**
 * 给定观察方向，求能让所有可见网格包围盒角点落入视锥的最小距离。
 * 逐网格取角点比整体包围盒更贴合扁平、展开后分散的部件。
 */
function fitDistance(boxes: THREE.Box3[], dir: THREE.Vector3, cam: THREE.PerspectiveCamera, margin: number) {
  const all = new THREE.Box3()
  boxes.forEach((b) => all.union(b))
  const center = all.getCenter(new THREE.Vector3())
  const fwd = dir.clone().negate()
  const up0 = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 1, 0)
  const right = new THREE.Vector3().crossVectors(fwd, up0).normalize()
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize()
  const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)
  const tanH = tanV * cam.aspect
  // 先求视平面内的偏移，使画面居中于投影范围而非包围盒中心
  let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity
  const pts: THREE.Vector3[] = []
  for (const b of boxes)
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(center)
      pts.push(p)
      const r = p.dot(right)
      const u = p.dot(up)
      minR = Math.min(minR, r); maxR = Math.max(maxR, r); minU = Math.min(minU, u); maxU = Math.max(maxU, u)
    }
  const shift = right.clone().multiplyScalar((minR + maxR) / 2).addScaledVector(up, (minU + maxU) / 2)
  center.add(shift)
  let dist = 0
  for (const p0 of pts) {
    const p = p0.clone().sub(shift)
    const depth = p.dot(dir) // 朝向相机为正
    dist = Math.max(dist, Math.abs(p.dot(right)) / tanH + depth, Math.abs(p.dot(up)) / tanV + depth)
  }
  return { center, dist: dist * margin }
}

function visibleBoxes(obj: THREE.Object3D) {
  const boxes: THREE.Box3[] = []
  obj.updateWorldMatrix(true, true)
  obj.traverseVisible((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.geometry && o.type !== 'Line2' && m.geometry.type !== 'SphereGeometry') {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      boxes.push(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld))
    }
  })
  return boxes
}

interface Anim {
  t: number
  dur: number
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  fromDir: THREE.Vector3
  toDir: THREE.Vector3
  fromDist: number
  toDist: number
}

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const controlsRef = useRef<OrbitControlsImpl>(null!)
  const anim = useRef<Anim | null>(null)
  const view = useStore((s) => s.view)
  const focus = useStore((s) => s.focus)
  const ready = useStore((s) => s.ready)

  const start = (toTarget: THREE.Vector3, toDir: THREE.Vector3, toDist: number, instant = false) => {
    const c = controlsRef.current
    const fromTarget = c.target.clone()
    const off = camera.position.clone().sub(fromTarget)
    anim.current = {
      t: instant ? 1 : 0,
      dur: 0.95,
      fromTarget,
      toTarget,
      fromDir: off.clone().normalize(),
      toDir,
      fromDist: off.length(),
      toDist,
    }
  }

  // 视角切换：计算当前（含展开位移）实际包围盒并适配
  useEffect(() => {
    if (!ready || !sceneRefs.assembly) return
    const box = visibleBoxes(sceneRefs.assembly)
    if (!box.length) return
    const c = controlsRef.current
    const dir = view.name === 'fit' ? camera.position.clone().sub(c.target).normalize() : DIRS[view.name].clone()
    const { center, dist } = fitDistance(box, dir, camera, 1.04)
    start(center, dir, dist, view.nonce === 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, ready])

  // 双击聚焦：以部件实际包围盒为目标，保持当前观察方向
  useEffect(() => {
    if (!focus) return
    const g = sceneRefs.parts.get(focus.id)
    if (!g) return
    const box = visibleBoxes(g)
    if (!box.length) return
    const c = controlsRef.current
    const dir = camera.position.clone().sub(c.target).normalize()
    const { center, dist } = fitDistance(box, dir, camera, 1.6)
    start(center, dir, Math.max(dist, 3.2))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  useFrame((_, dt) => {
    const a = anim.current
    const c = controlsRef.current
    if (!a || !c) return
    a.t = Math.min(1, a.t + dt / a.dur)
    const e = easeInOutCubic(a.t)
    const target = a.fromTarget.clone().lerp(a.toTarget, e)
    const q = new THREE.Quaternion().setFromUnitVectors(a.fromDir, a.toDir)
    const dir = a.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(q, e))
    const dist = THREE.MathUtils.lerp(a.fromDist, a.toDist, e)
    camera.position.copy(target).addScaledVector(dir, dist)
    c.target.copy(target)
    c.enableDamping = false
    c.update()
    if (a.t >= 1) {
      anim.current = null
      c.enableDamping = true
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      minDistance={2}
      maxDistance={120}
      rotateSpeed={0.8}
      zoomSpeed={0.9}
      onStart={() => {
        anim.current = null
      }}
    />
  )
}
