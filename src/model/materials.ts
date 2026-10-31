import * as THREE from 'three'

/** 可平铺的蒙皮纹理：雷达吸波涂层的斑驳色差 + 递归切分的面板线 + 紧固件 */
function panelTexture() {
  const size = 1024
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.fillStyle = '#e7e9ea'
  g.fillRect(0, 0, size, size)
  let seed = 7
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 2600; i++) {
    const s = 6 + rnd() * 50
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,66,72,0.045)'
    g.fillRect(rnd() * size, rnd() * size, s, s * (0.4 + rnd()))
  }
  // 低频色块：模拟修补涂层
  for (let i = 0; i < 26; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,46,52,0.06)'
    const w = 80 + rnd() * 220
    const h = 60 + rnd() * 160
    g.fillRect(rnd() * size, rnd() * size, w, h)
  }
  g.strokeStyle = 'rgba(38,44,50,0.38)'
  g.lineWidth = 1.6
  const split = (x: number, y: number, w: number, h: number, d: number) => {
    if (d > 3 || (w < 150 && h < 150) || (d > 1 && rnd() < 0.25)) {
      g.strokeRect(x + 0.5, y + 0.5, w, h)
      if (w > 90 && rnd() < 0.55) {
        g.fillStyle = 'rgba(38,44,50,0.32)'
        for (let k = 8; k < w - 6; k += 13) g.fillRect(x + k, y + 5, 1.6, 1.6)
      }
      return
    }
    if (w > h) {
      const k = w * (0.3 + rnd() * 0.4)
      split(x, y, k, h, d + 1)
      split(x + k, y, w - k, h, d + 1)
    } else {
      const k = h * (0.3 + rnd() * 0.4)
      split(x, y, w, k, d + 1)
      split(x, y + k, w, h - k, d + 1)
    }
  }
  split(0, 0, size, size, 0)
  // 锯齿状口盖（隐身设计常见的齿形边缘）
  g.strokeStyle = 'rgba(38,44,50,0.34)'
  for (let i = 0; i < 6; i++) {
    const x = rnd() * (size - 160)
    const y = rnd() * (size - 120)
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k <= 8; k++) g.lineTo(x + k * 18, y + (k % 2 ? 14 : 0))
    g.lineTo(x + 144, y + 90)
    for (let k = 8; k >= 0; k--) g.lineTo(x + k * 18, y + 90 + (k % 2 ? 14 : 0))
    g.closePath()
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** 有源相控阵 T/R 模块阵列纹理 */
function radarTexture() {
  const size = 512
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.fillStyle = '#3d3424'
  g.fillRect(0, 0, size, size)
  const n = 34
  const cell = size / n
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const l = 52 + ((i * 7 + j * 13) % 9)
      g.fillStyle = `hsl(40, 42%, ${l}%)`
      g.fillRect(i * cell + 1.5, j * cell + 1.5, cell - 3, cell - 3)
    }
  const grad = g.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.55)
  grad.addColorStop(0, 'rgba(255,240,200,0.12)')
  grad.addColorStop(1, 'rgba(0,0,0,0.25)')
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export type MatKey =
  | 'skin'
  | 'skinDark'
  | 'canopy'
  | 'frame'
  | 'titanium'
  | 'hot'
  | 'nozzle'
  | 'darkMetal'
  | 'cavity'
  | 'bay'
  | 'rubber'
  | 'chrome'
  | 'gear'
  | 'missile'
  | 'missileBand'
  | 'radar'
  | 'fuel'
  | 'screen'
  | 'interior'
  | 'seat'
  | 'yellow'
  | 'lamp'

let lib: Record<MatKey, THREE.MeshStandardMaterial> | null = null

export function materialLibrary() {
  if (lib) return lib
  const panel = panelTexture()
  const std = (p: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...p })
  const canopy = new THREE.MeshPhysicalMaterial({
    color: '#c9a65a',
    metalness: 0.55,
    roughness: 0.06,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  lib = {
    skin: std({ color: '#79828a', map: panel, metalness: 0.3, roughness: 0.6, envMapIntensity: 0.75 }),
    skinDark: std({ color: '#5f676e', map: panel, metalness: 0.3, roughness: 0.64, envMapIntensity: 0.7 }),
    canopy,
    frame: std({ color: '#3e4449', metalness: 0.4, roughness: 0.55 }),
    titanium: std({ color: '#a7adb2', metalness: 0.88, roughness: 0.32 }),
    hot: std({ color: '#7d6f66', metalness: 0.85, roughness: 0.42 }),
    nozzle: std({ color: '#5f656b', metalness: 0.7, roughness: 0.5 }),
    darkMetal: std({ color: '#3b4046', metalness: 0.65, roughness: 0.48 }),
    cavity: std({ color: '#15181b', metalness: 0.1, roughness: 0.95 }),
    bay: std({ color: '#cdd2d5', metalness: 0.2, roughness: 0.7 }),
    rubber: std({ color: '#1c1d1f', metalness: 0, roughness: 0.92 }),
    chrome: std({ color: '#dfe4e8', metalness: 1, roughness: 0.14 }),
    gear: std({ color: '#d8dbdc', metalness: 0.3, roughness: 0.48 }),
    missile: std({ color: '#e9eae6', metalness: 0.15, roughness: 0.5 }),
    missileBand: std({ color: '#c7a13a', metalness: 0.2, roughness: 0.6 }),
    radar: std({ map: radarTexture(), metalness: 0.55, roughness: 0.4, emissive: '#3a2a10', emissiveIntensity: 0.2 }),
    fuel: std({ color: '#e0a13c', metalness: 0.1, roughness: 0.35, transparent: true, opacity: 0.62, depthWrite: false }),
    screen: std({ color: '#0f2a22', emissive: '#3fe0a8', emissiveIntensity: 0.55, roughness: 0.3 }),
    interior: std({ color: '#30353a', metalness: 0.2, roughness: 0.82 }),
    seat: std({ color: '#3b3f36', metalness: 0.1, roughness: 0.85 }),
    yellow: std({ color: '#e5b522', metalness: 0.1, roughness: 0.6 }),
    lamp: std({ color: '#fffbe8', emissive: '#fff4cc', emissiveIntensity: 0.8 }),
  } as Record<MatKey, THREE.MeshStandardMaterial>
  lib.canopy = canopy
  for (const m of Object.values(lib)) {
    m.userData.baseOpacity = m.opacity
    m.userData.baseTransparent = m.transparent
    m.userData.baseDepthWrite = m.depthWrite
    m.userData.baseEmissive = m.emissive.clone()
    m.userData.baseEmissiveIntensity = m.emissiveIntensity
  }
  return lib
}
