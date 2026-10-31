import { useStore, VIEWS } from '../store'

export function ViewBar() {
  const view = useStore((s) => s.view.name)
  const setView = useStore((s) => s.setView)
  return (
    <div className="viewbar" role="toolbar" aria-label="观察视角">
      {VIEWS.map((v, i) => (
        <button key={v.key} className={`chip${view === v.key ? ' on' : ''}`} onClick={() => setView(v.key)} title={`快捷键 ${i + 1}`}>
          {v.label}
        </button>
      ))}
    </div>
  )
}

export function StageOverlay() {
  const progress = useStore((s) => s.progress)
  const playing = useStore((s) => s.playing)
  const dir = useStore((s) => s.dir)
  const pct = Math.round(progress * 100)
  const state = playing ? (dir === 1 ? '展开中' : '合拢中') : pct === 0 ? '完整机体' : pct === 100 ? '完全展开' : '已暂停'
  return (
    <>
      <div className="overlay tl">
        <div className="ov-title">保序展开</div>
        <div className="ov-sub">部件朝向不变 · 间距逐步拉开</div>
      </div>
      <div className="overlay tr">
        <span className="badge">
          {state} · {pct}%
        </span>
      </div>
      <div className="overlay bl hint">
        <span>拖动旋转</span>
        <span>滚轮缩放</span>
        <span>右键平移</span>
        <span>双击部件聚焦</span>
      </div>
    </>
  )
}

export function ControlBar() {
  const progress = useStore((s) => s.progress)
  const playing = useStore((s) => s.playing)
  const dir = useStore((s) => s.dir)
  const s = useStore()
  const expanding = playing ? dir === 1 : progress < 0.5
  const pauseDisabled = !playing && ((dir === 1 && progress >= 1) || (dir === -1 && progress <= 0))
  return (
    <div className="controls">
      <div className="ctrl-row">
        <button className="btn primary" onClick={s.toggleExplode}>
          {expanding ? (playing ? '展开中…' : '展开部件') : playing ? '合拢中…' : '合拢部件'}
        </button>
        <input
          className="slider"
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(progress * 1000)}
          onChange={(e) => s.setProgress(Number(e.target.value) / 1000)}
          aria-label="展开进度"
          style={{ ['--p' as string]: `${progress * 100}%` }}
        />
        <span className="pct">{Math.round(progress * 100)}%</span>
        <button className="btn" onClick={s.togglePause} disabled={pauseDisabled}>
          {playing ? '暂停' : '继续'}
        </button>
        <button className="btn" onClick={s.reset} title="快捷键 R">
          复原
        </button>
      </div>
      <div className="ctrl-row toggles">
        <Toggle on={s.shellTransparent} onClick={() => s.set({ shellTransparent: !s.shellTransparent })}>
          透视外壳
        </Toggle>
        <Toggle on={s.upperSkinHidden} onClick={() => s.set({ upperSkinHidden: !s.upperSkinHidden })}>
          隐藏上壳
        </Toggle>
        <Toggle on={!s.gearDown} onClick={() => s.set({ gearDown: !s.gearDown })}>
          {s.gearDown ? '收起起落架' : '放下起落架'}
        </Toggle>
        <Toggle on={s.showGuides} onClick={() => s.set({ showGuides: !s.showGuides })}>
          位置引导线
        </Toggle>
        <Toggle on={s.showLabels} onClick={() => s.set({ showLabels: !s.showLabels })}>
          部件标注
        </Toggle>
      </div>
      <p className="ctrl-note">展开只改变间距，不旋转、不重排部件；灰色虚线连接部件原位置。内部形状与舱段划分为教学示意，不代表真实工程结构。</p>
    </div>
  )
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className={`btn toggle${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  )
}
