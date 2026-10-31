import * as THREE from 'three'
import { smootherstep } from '../model/math'
import type { BuiltPart } from '../model/parts'

/** 展开时整机抬升，避免下移的部件穿过地面 */
export const LIFT = 1.45
/** 全局展开距离倍率：各部件方向向量统一缩放，相对位置关系不变 */
export const SPREAD = 1.3
const WINDOW = 0.6

/**
 * 位移只由当前进度决定（纯函数），不累加增量：
 * 任意进度来回拖动都会回到完全相同的位置，不会产生漂移。
 */
export const partEase = (p: number, delay: number) => smootherstep((p - delay) / WINDOW)
export const liftAt = (p: number) => LIFT * smootherstep(p)

export function partOffset(part: BuiltPart, p: number, out = new THREE.Vector3()) {
  const e = partEase(p, part.delay) * SPREAD
  return out.set(part.explode[0] * e, part.explode[1] * e, part.explode[2] * e)
}

/** 场景对象注册表：相机聚焦、全景适配需要读取实际几何 */
export const sceneRefs: { assembly: THREE.Group | null; parts: Map<string, THREE.Group> } = {
  assembly: null,
  parts: new Map(),
}
