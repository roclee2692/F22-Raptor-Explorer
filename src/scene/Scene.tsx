import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { GizmoHelper, GizmoViewport } from '@react-three/drei'
import { buildParts } from '../model/parts'
import { EXPLODE_DURATION, useStore } from '../store'
import { Part } from './Part'
import { Guides } from './Guides'
import { Ground, Lighting } from './Environment'
import { CameraRig } from './CameraRig'
import { liftAt, sceneRefs } from './explode'

/** 播放控制与起落架收放的时间推进（唯一写入 progress 的帧循环） */
function Animator() {
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = useStore.getState()
    const patch: Partial<typeof s> = {}
    if (s.playing) {
      let p = s.progress + (s.dir * s.speed * dt) / EXPLODE_DURATION
      let playing = true
      if (p >= 1) {
        p = 1
        playing = false
      } else if (p <= 0) {
        p = 0
        playing = false
      }
      patch.progress = p
      patch.playing = playing
      if (!playing && p === 0 && s.pendingView) {
        patch.pendingView = null
        patch.view = { name: s.pendingView, nonce: s.view.nonce + 1 }
      }
    }
    const gTarget = s.gearDown ? 1 : 0
    if (s.gearT !== gTarget) {
      const step = dt / 1.6
      patch.gearT = gTarget > s.gearT ? Math.min(1, s.gearT + step) : Math.max(0, s.gearT - step)
    }
    if (Object.keys(patch).length) useStore.setState(patch)
  })
  return null
}

function Aircraft() {
  const parts = useMemo(() => buildParts(), [])
  const ref = useRef<THREE.Group>(null!)
  useEffect(() => {
    sceneRefs.assembly = ref.current
    // 开发模式下暴露状态，便于在控制台或自动化测试中检查展开精度
    if (import.meta.env.DEV) Object.assign(window, { __f22: { useStore, sceneRefs, parts } })
    // 等首帧渲染完成再撤下加载层
    const id = requestAnimationFrame(() => requestAnimationFrame(() => useStore.setState({ ready: true })))
    return () => cancelAnimationFrame(id)
  }, [])
  useFrame(() => {
    ref.current.position.y = liftAt(useStore.getState().progress)
  })
  return (
    <group ref={ref}>
      {parts.map((p) => (
        <Part key={p.id} part={p} />
      ))}
      <Guides parts={parts} />
    </group>
  )
}

export function Scene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.1, far: 400, position: [22, 14, 30] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.95
      }}
      onPointerMissed={(e) => {
        // 单击空白处取消选择（拖拽旋转不触发 click）
        if (e.type === 'click') useStore.getState().select(null)
      }}
    >
      <Lighting />
      <Ground />
      <Aircraft />
      <Animator />
      <CameraRig />
      <GizmoHelper alignment="bottom-right" margin={[64, 64]}>
        <GizmoViewport axisColors={['#d0605e', '#5f9f62', '#4f7fc7']} labelColor="#ffffff" />
      </GizmoHelper>
    </Canvas>
  )
}
