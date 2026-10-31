import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Grid, Lightformer } from '@react-three/drei'
import { GROUND_Y } from '../model/geometry/body'

/** 本地生成的环境光（不依赖外部 HDR 下载），为金属材质提供柔和反射 */
export function Lighting() {
  return (
    <>
      <hemisphereLight args={['#eef3f7', '#8c928a', 0.45]} />
      <directionalLight
        position={[12, 22, 10]}
        intensity={1.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-14, 6, -12]} intensity={0.55} color="#dfe8f2" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#9aa4ad']} />
        <Lightformer intensity={1.3} rotation-x={Math.PI / 2} position={[0, 12, 0]} scale={[40, 40, 1]} />
        <Lightformer intensity={0.7} rotation-y={Math.PI / 2} position={[-20, 4, 0]} scale={[40, 8, 1]} />
        <Lightformer intensity={0.7} rotation-y={-Math.PI / 2} position={[20, 4, 0]} scale={[40, 8, 1]} />
        <Lightformer intensity={0.7} position={[0, 4, 20]} rotation-y={Math.PI} scale={[30, 6, 1]} />
        <Lightformer intensity={0.5} color="#a8ae9f" rotation-x={-Math.PI / 2} position={[0, -6, 0]} scale={[40, 40, 1]} />
      </Environment>
    </>
  )
}

function groundTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(256, 256, 20, 256, 256, 256)
  grad.addColorStop(0, 'rgba(214,220,214,1)')
  grad.addColorStop(0.55, 'rgba(214,220,214,0.85)')
  grad.addColorStop(1, 'rgba(214,220,214,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** 简洁地面：渐隐的圆形地坪 + 阴影接收 + 淡网格；相机转到地面以下时自动隐藏 */
export function Ground() {
  const group = useRef<THREE.Group>(null!)
  const tex = useMemo(groundTexture, [])
  useFrame(({ camera }) => {
    group.current.visible = camera.position.y > GROUND_Y + 0.05
  })
  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2} position={[0, GROUND_Y - 0.01, 0]} raycast={() => {}}>
        <circleGeometry args={[70, 64]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, GROUND_Y, 0]} receiveShadow raycast={() => {}}>
        <circleGeometry args={[30, 64]} />
        <shadowMaterial transparent opacity={0.22} />
      </mesh>
      <Grid
        position={[0, GROUND_Y + 0.002, 0]}
        args={[120, 120]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#b4bec4"
        sectionSize={5}
        sectionThickness={0.9}
        sectionColor="#9eaab2"
        fadeDistance={60}
        fadeStrength={2}
        infiniteGrid
        raycast={() => {}}
      />
    </group>
  )
}
