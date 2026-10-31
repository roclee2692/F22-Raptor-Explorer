import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import type { BuiltPart } from '../model/parts'
import { useStore } from '../store'
import { partOffset } from './explode'
import { isPartHidden } from './Part'

/** 位置引导线：从部件原始锚点到当前锚点的灰色虚线，并在原位留一个小点 */
export function Guides({ parts }: { parts: BuiltPart[] }) {
  const linesRef = useRef<THREE.LineSegments>(null!)
  const pointsRef = useRef<THREE.Points>(null!)
  const { lineGeo, pointGeo } = useMemo(() => {
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts.length * 6), 3))
    const pointGeo = new THREE.BufferGeometry()
    pointGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts.length * 3), 3))
    return { lineGeo, pointGeo }
  }, [parts])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const s = useStore.getState()
    const on = s.showGuides && s.progress > 0.002
    linesRef.current.visible = on
    pointsRef.current.visible = on
    if (!on) return
    const lp = lineGeo.getAttribute('position') as THREE.BufferAttribute
    const pp = pointGeo.getAttribute('position') as THREE.BufferAttribute
    parts.forEach((p, i) => {
      const a = p.anchor
      const off = isPartHidden(s, p) ? tmp.set(0, 0, 0) : partOffset(p, s.progress, tmp)
      lp.setXYZ(i * 2, a.x, a.y, a.z)
      lp.setXYZ(i * 2 + 1, a.x + off.x, a.y + off.y, a.z + off.z)
      pp.setXYZ(i, a.x, a.y, a.z)
    })
    lp.needsUpdate = true
    pp.needsUpdate = true
    lineGeo.computeBoundingSphere()
    pointGeo.computeBoundingSphere()
    linesRef.current.computeLineDistances()
  })

  return (
    <group>
      <lineSegments ref={linesRef} geometry={lineGeo} renderOrder={4} raycast={() => {}}>
        <lineDashedMaterial color="#6f7a84" dashSize={0.18} gapSize={0.12} transparent opacity={0.85} depthTest={false} />
      </lineSegments>
      <points ref={pointsRef} geometry={pointGeo} renderOrder={4} raycast={() => {}}>
        <pointsMaterial color="#8a949c" size={5} sizeAttenuation={false} depthTest={false} />
      </points>
    </group>
  )
}
