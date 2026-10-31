import { create } from 'zustand'

export type ViewName = 'iso' | 'top' | 'front' | 'left' | 'right' | 'back' | 'bottom' | 'fit'

export const VIEWS: { key: ViewName; label: string }[] = [
  { key: 'iso', label: '立体' },
  { key: 'top', label: '俯视' },
  { key: 'front', label: '正面' },
  { key: 'left', label: '左侧' },
  { key: 'right', label: '右侧' },
  { key: 'back', label: '后方' },
  { key: 'bottom', label: '底部' },
  { key: 'fit', label: '全景适配' },
]

/** 0→100% 展开一次所需秒数 */
export const EXPLODE_DURATION = 4.2

interface State {
  progress: number
  playing: boolean
  dir: 1 | -1
  speed: number
  gearDown: boolean
  gearT: number
  selectedId: string | null
  hoveredId: string | null
  hidden: Record<string, boolean>
  ghost: Record<string, boolean>
  isolateId: string | null
  shellTransparent: boolean
  upperSkinHidden: boolean
  showGuides: boolean
  showLabels: boolean
  view: { name: ViewName; nonce: number }
  /** 复原时等合拢结束再切换视角，按完整机体的包围盒取景 */
  pendingView: ViewName | null
  focus: { id: string; nonce: number } | null
  ready: boolean
  tab: 'info' | 'list'
  modal: 'help' | 'about' | null

  setProgress: (p: number) => void
  toggleExplode: () => void
  togglePause: () => void
  reset: () => void
  select: (id: string | null) => void
  setHovered: (id: string | null) => void
  toggleHidden: (id: string) => void
  toggleGhost: (id: string) => void
  isolate: (id: string | null) => void
  showAll: () => void
  setView: (name: ViewName) => void
  focusPart: (id: string) => void
  set: (p: Partial<State>) => void
}

export const useStore = create<State>((set, get) => ({
  progress: 0,
  playing: false,
  dir: 1,
  speed: 1,
  gearDown: true,
  gearT: 1,
  selectedId: null,
  hoveredId: null,
  hidden: {},
  ghost: {},
  isolateId: null,
  shellTransparent: false,
  upperSkinHidden: false,
  showGuides: true,
  showLabels: true,
  view: { name: 'iso', nonce: 0 },
  pendingView: null,
  focus: null,
  ready: false,
  tab: 'info',
  modal: null,

  setProgress: (p) => set({ progress: Math.min(1, Math.max(0, p)), playing: false, pendingView: null }),
  toggleExplode: () => {
    const { progress, playing, dir } = get()
    // 正在播放时按钮语义为“反向”；静止时到过半就合拢，否则展开
    const next: 1 | -1 = playing ? (dir === 1 ? -1 : 1) : progress >= 0.5 ? -1 : 1
    set({ dir: next, playing: true, speed: 1 })
  },
  togglePause: () => {
    const { playing, progress, dir } = get()
    if (playing) return set({ playing: false })
    if ((dir === 1 && progress >= 1) || (dir === -1 && progress <= 0)) return
    set({ playing: true })
  },
  reset: () =>
    set((s) => ({
      dir: -1,
      playing: s.progress > 0,
      speed: 2.4,
      hidden: {},
      ghost: {},
      isolateId: null,
      selectedId: null,
      shellTransparent: false,
      upperSkinHidden: false,
      gearDown: true,
      ...(s.progress > 0 ? { pendingView: 'iso' as const } : { view: { name: 'iso' as const, nonce: s.view.nonce + 1 } }),
    })),
  select: (id) => set((s) => ({ selectedId: id, tab: id ? 'info' : s.tab })),
  setHovered: (id) => set({ hoveredId: id }),
  toggleHidden: (id) => set((s) => ({ hidden: { ...s.hidden, [id]: !s.hidden[id] } })),
  toggleGhost: (id) => set((s) => ({ ghost: { ...s.ghost, [id]: !s.ghost[id] } })),
  isolate: (id) => set({ isolateId: id }),
  showAll: () => set({ hidden: {}, ghost: {}, isolateId: null, upperSkinHidden: false, shellTransparent: false }),
  setView: (name) => set((s) => ({ view: { name, nonce: s.view.nonce + 1 } })),
  focusPart: (id) => set((s) => ({ focus: { id, nonce: (s.focus?.nonce ?? 0) + 1 }, selectedId: id })),
  set: (p) => set(p),
}))
