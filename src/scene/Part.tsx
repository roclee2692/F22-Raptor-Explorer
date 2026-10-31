import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import type { BuiltPart, MeshSpec } from '../model/parts'
import { materialLibrary, type MatKey } from '../model/materials'
import { useStore } from '../store'
import { partOffset, sceneRefs } from './explode'

const SELECT = new THREE.Color('#2f7bff')
const HOVER = new THREE.Color('#6aa6ff')
const noRaycast = () => {}

type S = ReturnType<typeof useStore.getState>
export function isPartHidden(s: S, part: BuiltPart) {
  return Boolean(
    s.hidden[part.id] || (s.isolateId && s.isolateId !== part.id) || (s.upperSkinHidden && part.tags.includes('upperSkin')),
  )
}
function isPartGhost(s: S, part: BuiltPart) {
  return Boolean(s.ghost[part.id] || (s.shellTransparent && part.tags.includes('skin') && s.isolateId !== part.id))
}

export function Part({ part }: { part: BuiltPart }) {
  const groupRef = useRef<THREE.Group>(null!)
  const rigRefs = useRef<Record<string, THREE.Group | null>>({})
  const meshRefs = useRef<THREE.Mesh[]>([])
  const lastKey = useRef('')
  const select = useStore((s) => s.select)
  const focusPart = useStore((s) => s.focusPart)
  const setHovered = useStore((s) => s.setHovered)

  // 每个部件独立的材质副本，便于单独透明化 / 高亮
  const mats = useMemo(() => {
    const lib = materialLibrary()
    const map = new Map<MatKey, THREE.MeshStandardMaterial>()
    for (const ms of part.meshes) {
      if (map.has(ms.mat)) continue
      const src = lib[ms.mat]
      const c = src.clone()
      c.userData = { ...src.userData, baseEmissive: src.emissive.clone() }
      map.set(ms.mat, c)
    }
    return map
  }, [part])

  const byRig = useMemo(() => {
    const out: Record<string, MeshSpec[]> = { '': [] }
    for (const ms of part.meshes) (out[ms.rig ?? ''] ??= []).push(ms)
    return out
  }, [part])

  useEffect(() => {
    sceneRefs.parts.set(part.id, groupRef.current)
    return () => {
      sceneRefs.parts.delete(part.id)
    }
  }, [part.id])

  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])

  useFrame(() => {
    const s = useStore.getState()
    partOffset(part, s.progress, groupRef.current.position)
    const k = 1 - s.gearT
    for (const [name, rig] of Object.entries(part.rigs)) {
      const g = rigRefs.current[name]
      if (!g) continue
      g.rotation.set(0, 0, 0)
      g.rotation[rig.axis] = rig.angle * k
      g.position.set(rig.pivot.x, rig.pivot.y + (rig.lift ?? 0) * k, rig.pivot.z)
      g.visible = !(rig.hideWhenUp && s.gearT < 0.02)
    }
    const hidden = isPartHidden(s, part)
    const ghost = !hidden && isPartGhost(s, part)
    const hl = s.selectedId === part.id ? 2 : s.hoveredId === part.id ? 1 : 0
    const key = `${hidden}|${ghost}|${hl}`
    if (key === lastKey.current) return
    lastKey.current = key
    groupRef.current.visible = !hidden
    mats.forEach((m) => {
      const u = m.userData
      const wasTransparent = m.transparent
      if (ghost) {
        m.transparent = true
        m.opacity = Math.min(u.baseOpacity, 0.16)
        m.depthWrite = false
      } else {
        m.transparent = u.baseTransparent
        m.opacity = u.baseOpacity
        m.depthWrite = u.baseDepthWrite
      }
      if (hl) {
        m.emissive.copy(hl === 2 ? SELECT : HOVER)
        m.emissiveIntensity = hl === 2 ? 0.42 : 0.2
      } else {
        m.emissive.copy(u.baseEmissive)
        m.emissiveIntensity = u.baseEmissiveIntensity
      }
      if (wasTransparent !== m.transparent) m.needsUpdate = true
    })
    // 透明或隐藏的部件不拦截点击，便于直接选中内部结构
    for (const mesh of meshRefs.current) {
      mesh.raycast = ghost || hidden ? noRaycast : THREE.Mesh.prototype.raycast
      mesh.castShadow = !ghost
    }
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return // 拖拽旋转后松开不算点击
    e.stopPropagation()
    select(part.id)
  }
  const onDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    focusPart(part.id)
  }
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setHovered(part.id)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (useStore.getState().hoveredId === part.id) setHovered(null)
    document.body.style.cursor = ''
  }

  meshRefs.current = []
  const renderMeshes = (list: MeshSpec[]) =>
    list.map((ms, i) => (
      <mesh
        key={i}
        ref={(r) => {
          if (r) meshRefs.current.push(r)
        }}
        geometry={ms.geo}
        material={mats.get(ms.mat)}
        castShadow
        receiveShadow
      />
    ))

  return (
    <group ref={groupRef} name={part.id} onClick={onClick} onDoubleClick={onDoubleClick} onPointerOver={onOver} onPointerOut={onOut}>
      {renderMeshes(byRig[''])}
      {Object.entries(part.rigs).map(([name, rig]) => (
        <group key={name} ref={(r) => (rigRefs.current[name] = r)} position={rig.pivot}>
          <group position={[-rig.pivot.x, -rig.pivot.y, -rig.pivot.z]}>{renderMeshes(byRig[name] ?? [])}</group>
        </group>
      ))}
      <PartLabel part={part} />
    </group>
  )
}

function PartLabel({ part }: { part: BuiltPart }) {
  const show = useStore((s) => s.showLabels && !isPartHidden(s, part))
  const expanded = useStore((s) => s.progress > 0.3)
  const active = useStore((s) => s.selectedId === part.id || s.hoveredId === part.id)
  const selected = useStore((s) => s.selectedId === part.id)
  const select = useStore((s) => s.select)
  const tip = useMemo(() => part.anchor.clone().add(part.labelOffset), [part])
  if (!show) return null
  const full = expanded || active
  return (
    <group>
      <Line points={[part.anchor, tip]} color={selected ? '#2f7bff' : '#55616d'} lineWidth={selected ? 1.6 : 1} transparent opacity={0.75} depthTest={false} renderOrder={5} />
      <mesh position={part.anchor} renderOrder={6}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshBasicMaterial color={selected ? '#2f7bff' : '#2b333b'} depthTest={false} />
      </mesh>
      <Html position={tip} center zIndexRange={[15, 0]} style={{ pointerEvents: 'auto' }}>
        <button
          className={`plabel${selected ? ' sel' : ''}${full ? '' : ' compact'}`}
          onClick={(e) => {
            e.stopPropagation()
            select(part.id)
          }}
          title={part.name}
        >
          <span className="no">{part.no}</span>
          {full && <span className="nm">{part.name}</span>}
        </button>
      </Html>
    </group>
  )
}
