import * as THREE from 'three'
import type { MatKey } from './materials'
import {
  buildAftStructure, buildCanopy, buildDorsal, buildForwardFuselage, buildIntake, buildLowerFuselage, buildRadome,
} from './geometry/body'
import { buildLEF, buildStab, buildTrailingEdge, buildVTail, buildWing } from './geometry/surfaces'
import { buildEngine, buildNozzle } from './geometry/propulsion'
import { buildMainGear, buildNoseGear } from './geometry/gear'
import { buildCannon, buildCockpit, buildFuelTank, buildMainBay, buildRadar, buildSideBay } from './geometry/internals'
import { PART_INFO } from '../data/partInfo'

export type GroupKey = 'nose' | 'fuselage' | 'wing' | 'tail' | 'power' | 'weapons' | 'gear'
export const GROUPS: { key: GroupKey; name: string }[] = [
  { key: 'nose', name: '机头与座舱' },
  { key: 'fuselage', name: '机身' },
  { key: 'wing', name: '机翼与舵面' },
  { key: 'tail', name: '尾翼' },
  { key: 'power', name: '动力系统' },
  { key: 'weapons', name: '武器系统' },
  { key: 'gear', name: '起落架' },
]

/** skin：外壳（透视外壳作用对象）；upperSkin：上部蒙皮（隐藏上壳作用对象）；internal：内部教学示意 */
export type Tag = 'skin' | 'upperSkin' | 'internal' | 'gear'

export interface MeshSpec {
  geo: THREE.BufferGeometry
  mat: MatKey
  rig?: string
}

/** 起落架收放的转轴：gearT=1 放下（几何体原样），gearT=0 收起（绕枢轴转 angle，并上提 lift） */
export interface RigDef {
  pivot: THREE.Vector3
  axis: 'x' | 'z'
  angle: number
  lift?: number
  hideWhenUp?: boolean
}

interface PartDef {
  id: string
  name: string
  en: string
  group: GroupKey
  tags: Tag[]
  /** 100% 展开时的平移量（米）。只平移、不旋转，保证可逆且不丢失原位 */
  explode: [number, number, number]
  /** 分阶段展开的起始进度（0–0.4），外层先离开、内部后离开；起落架先于发动机移出，避免轨迹交叉 */
  delay: number
  build: () => { meshes: MeshSpec[]; rigs?: Record<string, RigDef> }
}

export interface BuiltPart extends Omit<PartDef, 'build'> {
  no: number
  meshes: MeshSpec[]
  rigs: Record<string, RigDef>
  anchor: THREE.Vector3
  labelOffset: THREE.Vector3
}

const m = (geo: THREE.BufferGeometry, mat: MatKey, rig?: string): MeshSpec => ({ geo, mat, rig })
const side = (s: 1 | -1, l: string, r: string) => (s === 1 ? r : l)

const sided = (s: 1 | -1) => ({ id: s === 1 ? 'R' : 'L', zh: s === 1 ? '右' : '左' })

function wingParts(s: 1 | -1): PartDef[] {
  const k = sided(s)
  return [
    {
      id: `wing${k.id}`, name: `${k.zh}机翼`, en: `${side(s, 'Left', 'Right')} Wing`, group: 'wing', tags: [],
      explode: [0, 0.7, s * 2.6], delay: 0.12,
      build: () => ({ meshes: [m(buildWing(s), 'skin')] }),
    },
    {
      id: `lef${k.id}`, name: `${k.zh}前缘襟翼`, en: 'Leading-Edge Flap', group: 'wing', tags: [],
      explode: [0.85, 0.7, s * 3.05], delay: 0.06,
      build: () => ({ meshes: [m(buildLEF(s), 'skin')] }),
    },
    {
      id: `te${k.id}`, name: `${k.zh}襟副翼 / 副翼`, en: 'Flaperon & Aileron', group: 'wing', tags: [],
      explode: [-0.85, 0.7, s * 2.75], delay: 0.06,
      build: () => ({ meshes: [m(buildTrailingEdge(s), 'skin')] }),
    },
  ]
}

const DEFS: PartDef[] = [
  {
    id: 'radome', name: '雷达罩', en: 'Radome', group: 'nose', tags: ['skin'], explode: [3.4, 0, 0], delay: 0,
    build: () => ({ meshes: [m(buildRadome(), 'skin')] }),
  },
  {
    id: 'radar', name: 'AN/APG-77 雷达', en: 'AESA Radar', group: 'nose', tags: ['internal'], explode: [1.7, 0.25, 0], delay: 0.2,
    build: () => {
      const r = buildRadar()
      return { meshes: [m(r.face, 'radar'), m(r.rim, 'darkMetal'), m(r.dark, 'darkMetal')] }
    },
  },
  {
    id: 'forwardFuselage', name: '前机身', en: 'Forward Fuselage', group: 'nose', tags: ['skin'], explode: [1.0, 0, 0], delay: 0.2,
    build: () => ({ meshes: [m(buildForwardFuselage(), 'skin')] }),
  },
  {
    id: 'canopy', name: '座舱盖', en: 'Canopy', group: 'nose', tags: [], explode: [1.0, 1.8, 0], delay: 0,
    build: () => {
      const c = buildCanopy()
      return { meshes: [m(c.glass, 'canopy'), m(c.frame, 'frame')] }
    },
  },
  {
    id: 'cockpit', name: '座舱与弹射座椅', en: 'Cockpit & ACES II Seat', group: 'nose', tags: ['internal'], explode: [1.0, 0.9, 0], delay: 0.2,
    build: () => {
      const c = buildCockpit()
      return {
        meshes: [m(c.tub, 'interior'), m(c.panel, 'interior'), m(c.screens, 'screen'), m(c.hud, 'canopy'), m(c.seat, 'seat'), m(c.handle, 'yellow')],
      }
    },
  },
  {
    id: 'dorsalSkin', name: '机背上蒙皮', en: 'Upper Fuselage Skin', group: 'fuselage', tags: ['skin', 'upperSkin'],
    explode: [-0.4, 3.0, 0], delay: 0,
    build: () => ({ meshes: [m(buildDorsal(), 'skin')] }),
  },
  {
    id: 'lowerFuselage', name: '机身中段与尾撑', en: 'Center Fuselage & Tail Booms', group: 'fuselage', tags: ['skin'],
    explode: [0, 0, 0], delay: 0,
    build: () => {
      const a = buildAftStructure()
      return { meshes: [m(buildLowerFuselage(), 'skin'), m(a.booms, 'skin'), m(a.cap, 'skinDark')] }
    },
  },
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `intake${k.id}`, name: `${k.zh}进气道`, en: `${side(s, 'Left', 'Right')} Caret Inlet`, group: 'fuselage', tags: ['skin'],
      explode: [0.2, -0.35, s * 1.7], delay: 0.12,
      build: () => {
        const g = buildIntake(s)
        return { meshes: [m(g.shell, 'skin'), m(g.throat, 'cavity'), m(g.lipEdge, 'skinDark')] }
      },
    }
  }),
  {
    id: 'fuelTank', name: '油箱（示意）', en: 'Fuel Tanks (schematic)', group: 'fuselage', tags: ['internal'],
    explode: [0, 1.45, 0], delay: 0.2,
    build: () => ({ meshes: [m(buildFuelTank(), 'fuel')] }),
  },
  ...wingParts(-1),
  ...wingParts(1),
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `vtail${k.id}`, name: `${k.zh}垂尾与方向舵`, en: 'Vertical Tail & Rudder', group: 'tail', tags: [],
      explode: [0, 1.5, s * 1.0], delay: 0.12,
      build: () => ({ meshes: [m(buildVTail(s), 'skin')] }),
    }
  }),
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `stab${k.id}`, name: `${k.zh}全动平尾`, en: 'All-Moving Stabilator', group: 'tail', tags: [],
      explode: [-1.6, 0, s * 1.4], delay: 0.06,
      build: () => ({ meshes: [m(buildStab(s), 'skin')] }),
    }
  }),
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `engine${k.id}`, name: `${k.zh} F119 发动机`, en: 'F119-PW-100 Turbofan', group: 'power', tags: ['internal'],
      explode: [-0.6, -1.7, s * 1.2], delay: 0.36,
      build: () => {
        const e = buildEngine(s)
        return {
          meshes: [m(e.casing, 'titanium'), m(e.hot, 'hot'), m(e.dark, 'darkMetal'), m(e.blades, 'titanium'), m(e.pipes, 'chrome'), m(e.cavity, 'cavity')],
        }
      },
    }
  }),
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `nozzle${k.id}`, name: `${k.zh}二元矢量喷管`, en: '2D Thrust-Vectoring Nozzle', group: 'power', tags: [],
      explode: [-2.6, -1.7, s * 1.2], delay: 0.36,
      build: () => {
        const n = buildNozzle(s)
        return { meshes: [m(n.duct, 'nozzle'), m(n.plates, 'nozzle'), m(n.cavity, 'cavity')] }
      },
    }
  }),
  {
    id: 'mainBay', name: '主武器舱', en: 'Main Weapons Bay', group: 'weapons', tags: ['internal'], explode: [0, -1.6, 0], delay: 0.28,
    build: () => {
      const b = buildMainBay()
      return {
        meshes: [m(b.missiles, 'missile'), m(b.fins, 'missile'), m(b.bands, 'missileBand'), m(b.rails, 'darkMetal'), m(b.walls, 'bay'), m(b.doors, 'skin')],
      }
    },
  },
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `sideBay${k.id}`, name: `${k.zh}侧武器舱`, en: 'Side Weapons Bay', group: 'weapons', tags: ['internal'],
      explode: [0, -2.0, s * 0.9], delay: 0.28,
      build: () => {
        const b = buildSideBay(s)
        return { meshes: [m(b.body, 'missile'), m(b.fins, 'missile'), m(b.band, 'missileBand'), m(b.rails, 'darkMetal'), m(b.walls, 'bay')] }
      },
    }
  }),
  {
    id: 'cannon', name: 'M61A2 航炮', en: 'M61A2 20 mm Cannon', group: 'weapons', tags: ['internal'], explode: [0, 0.6, 2.0], delay: 0.2,
    build: () => {
      const c = buildCannon()
      return { meshes: [m(c.barrels, 'darkMetal'), m(c.housing, 'darkMetal'), m(c.drum, 'nozzle')] }
    },
  },
  {
    id: 'noseGear', name: '前起落架', en: 'Nose Landing Gear', group: 'gear', tags: ['gear'], explode: [1.0, -0.4, 0], delay: 0.16,
    build: () => {
      const g = buildNoseGear()
      return {
        meshes: [
          m(g.strut, 'gear', 'strut'), m(g.oleo, 'chrome', 'strut'), m(g.tire, 'rubber', 'strut'), m(g.hub, 'gear', 'strut'), m(g.lamp, 'lamp', 'strut'),
          m(g.doorL, 'skin', 'doorL'), m(g.doorR, 'skin', 'doorR'),
        ],
        rigs: {
          strut: { pivot: g.pivot, axis: 'z', angle: Math.PI / 2, lift: 0.3, hideWhenUp: true },
          doorL: { pivot: g.doorHingeL, axis: 'x', angle: -Math.PI / 2 },
          doorR: { pivot: g.doorHingeR, axis: 'x', angle: Math.PI / 2 },
        },
      }
    },
  },
  ...([-1, 1] as const).map((s): PartDef => {
    const k = sided(s)
    return {
      id: `mainGear${k.id}`, name: `${k.zh}主起落架`, en: 'Main Landing Gear', group: 'gear', tags: ['gear'],
      explode: [0, -0.75, s * 1.2], delay: 0.16,
      build: () => {
        const g = buildMainGear(s)
        return {
          meshes: [
            m(g.strut, 'gear', 'strut'), m(g.oleo, 'chrome', 'strut'), m(g.tire, 'rubber', 'strut'), m(g.hub, 'gear', 'strut'),
            m(g.door, 'skin', 'door'),
          ],
          rigs: {
            strut: { pivot: g.pivot, axis: 'x', angle: s * (Math.PI / 2), lift: 0.15, hideWhenUp: true },
            door: { pivot: g.doorHinge, axis: 'x', angle: s * (Math.PI / 2) },
          },
        }
      },
    }
  }),
]

let cache: BuiltPart[] | null = null

/** 构建全部部件（只执行一次）。锚点取几何包围盒中心，用于标注、引导线和聚焦 */
export function buildParts(): BuiltPart[] {
  if (cache) return cache
  cache = DEFS.map((d, i) => {
    const { meshes, rigs } = d.build()
    const bb = new THREE.Box3()
    meshes.forEach((ms) => {
      ms.geo.computeBoundingBox()
      bb.union(ms.geo.boundingBox!)
      ms.geo.computeBoundingSphere()
    })
    const anchor = bb.getCenter(new THREE.Vector3())
    const dir = new THREE.Vector3(...d.explode)
    const lift = dir.y < -0.2 ? -1 : 1
    const labelOffset = new THREE.Vector3(dir.x * 0.12, lift * (0.75 + bb.getSize(new THREE.Vector3()).y * 0.35), Math.sign(anchor.z) * 0.35)
    const { build: _build, ...rest } = d
    void _build
    return { ...rest, no: i + 1, meshes, rigs: rigs ?? {}, anchor, labelOffset }
  })
  return cache
}

export const partInfo = (id: string) => PART_INFO[id.replace(/[LR]$/, '')] ?? PART_INFO[id]
