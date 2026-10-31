import { useMemo, useState } from 'react'
import { buildParts, GROUPS, partInfo, type BuiltPart } from '../model/parts'
import { AIRCRAFT_SPECS } from '../data/partInfo'
import { useStore } from '../store'

export function SidePanel() {
  const parts = useMemo(() => buildParts(), [])
  const tab = useStore((s) => s.tab)
  const set = useStore((s) => s.set)
  return (
    <aside className="side">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'info'} className={tab === 'info' ? 'on' : ''} onClick={() => set({ tab: 'info' })}>
          部件介绍
        </button>
        <button role="tab" aria-selected={tab === 'list'} className={tab === 'list' ? 'on' : ''} onClick={() => set({ tab: 'list' })}>
          部件目录 <span className="count">{parts.length}</span>
        </button>
      </div>
      <div className="side-body">{tab === 'info' ? <InfoPane parts={parts} /> : <Catalog parts={parts} />}</div>
    </aside>
  )
}

function InfoPane({ parts }: { parts: BuiltPart[] }) {
  const selectedId = useStore((s) => s.selectedId)
  const part = parts.find((p) => p.id === selectedId)
  if (!part) return <Overview />
  return <PartDetail part={part} parts={parts} />
}

function Overview() {
  const set = useStore((s) => s.set)
  return (
    <div className="pane">
      <div className="eyebrow">从整体开始观察</div>
      <h2 className="pname">F-22 猛禽</h2>
      <div className="psub">第五代隐身制空战斗机 · 整体布局与主要部件</div>
      <p className="para">
        先拖动模型观察整机外形，再点击「展开部件」。每个部件保持原有朝向，只沿各自方向平移拉开间距；拖动进度条可停在任意进度，来回拖动都会回到同一位置。
      </p>
      <h3 className="h3">推荐观察顺序</h3>
      <ol className="steps">
        <li>完整外形：切换「正面 / 俯视」，看菱形机头、平行边缘与外倾双垂尾</li>
        <li>展开结构：拖动进度条到 50% 左右，看外壳与舵面如何分层离开</li>
        <li>点击部件：查看名称、位置、功能与工作原理</li>
        <li>内部空间：开启「透视外壳」或「隐藏上壳」，再点选发动机、油箱和武器舱</li>
      </ol>
      <h3 className="h3">公开参数（约值）</h3>
      <dl className="specs">
        {AIRCRAFT_SPECS.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="h3">模型说明</h3>
      <p className="para muted">
        外形为程序化建模，依据公开三视图的比例与公开的几何角度（如前缘后掠 42°、垂尾外倾 28°）近似构建，并非官方 CAD。内部结构与舱段划分属于教学简化示意。
      </p>
      <button className="btn wide" onClick={() => set({ tab: 'list' })}>
        浏览部件目录
      </button>
    </div>
  )
}

function PartDetail({ part, parts }: { part: BuiltPart; parts: BuiltPart[] }) {
  const s = useStore()
  const info = partInfo(part.id)
  const group = GROUPS.find((g) => g.key === part.group)?.name
  const hidden = !!s.hidden[part.id]
  const ghost = !!s.ghost[part.id]
  const isolated = s.isolateId === part.id
  const idx = parts.indexOf(part)
  const go = (d: number) => s.select(parts[(idx + d + parts.length) % parts.length].id)
  return (
    <div className="pane">
      <div className="detail-head">
        <span className="no-badge">{part.no}</span>
        <div>
          <div className="eyebrow">{group}</div>
          <h2 className="pname">{part.name}</h2>
          <div className="psub">{part.en}</div>
        </div>
      </div>
      <div className="actions">
        <button className="btn" onClick={() => s.focusPart(part.id)}>
          聚焦
        </button>
        <button className={`btn${isolated ? ' on' : ''}`} onClick={() => s.isolate(isolated ? null : part.id)}>
          {isolated ? '恢复整体' : '单独查看'}
        </button>
        <button className={`btn${ghost ? ' on' : ''}`} onClick={() => s.toggleGhost(part.id)}>
          {ghost ? '取消透明' : '透明化'}
        </button>
        <button className={`btn${hidden ? ' on' : ''}`} onClick={() => s.toggleHidden(part.id)}>
          {hidden ? '显示' : '隐藏'}
        </button>
      </div>
      {info && (
        <>
          <Field label="位置">{info.position}</Field>
          <Field label="功能">{info.func}</Field>
          <Field label="工作原理">{info.principle}</Field>
          {info.note && <div className="note">教学说明：{info.note}</div>}
        </>
      )}
      <div className="pager">
        <button className="btn" onClick={() => go(-1)}>
          ← 上一个
        </button>
        <button className="btn" onClick={() => s.select(null)}>
          整机概览
        </button>
        <button className="btn" onClick={() => go(1)}>
          下一个 →
        </button>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <div className="flabel">{label}</div>
      <p className="para">{children}</p>
    </div>
  )
}

function Catalog({ parts }: { parts: BuiltPart[] }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const filtered = parts.filter((p) => !q || p.name.includes(q) || p.en.toLowerCase().includes(q.toLowerCase()) || String(p.no) === q)
  const visibleCount = parts.filter((p) => !s.hidden[p.id]).length
  return (
    <div className="pane">
      <div className="cat-tools">
        <input className="search" placeholder="搜索部件名称或编号" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={s.showAll}>
          全部显示
        </button>
      </div>
      {GROUPS.map((g) => {
        const list = filtered.filter((p) => p.group === g.key)
        if (!list.length) return null
        return (
          <div key={g.key} className="cat-group">
            <div className="cat-title">{g.name}</div>
            {list.map((p) => {
              const sel = s.selectedId === p.id
              const hidden = !!s.hidden[p.id]
              const ghost = !!s.ghost[p.id]
              return (
                <div
                  key={p.id}
                  className={`cat-row${sel ? ' sel' : ''}${hidden ? ' off' : ''}`}
                  onClick={() => useStore.setState({ selectedId: p.id })}
                  onDoubleClick={() => s.focusPart(p.id)}
                  onMouseEnter={() => s.setHovered(p.id)}
                  onMouseLeave={() => s.setHovered(null)}
                >
                  <span className="no">{p.no}</span>
                  <span className="cat-name">
                    {p.name}
                    <small>{p.en}</small>
                  </span>
                  <button
                    className={`icon${ghost ? ' on' : ''}`}
                    title={ghost ? '取消透明' : '透明化'}
                    onClick={(e) => {
                      e.stopPropagation()
                      s.toggleGhost(p.id)
                    }}
                  >
                    ◐
                  </button>
                  <button
                    className={`icon${hidden ? ' on' : ''}`}
                    title={hidden ? '显示' : '隐藏'}
                    onClick={(e) => {
                      e.stopPropagation()
                      s.toggleHidden(p.id)
                    }}
                  >
                    {hidden ? '○' : '●'}
                  </button>
                </div>
              )
            })}
          </div>
        )
      })}
      <div className="cat-foot">
        {visibleCount} / {parts.length} 个部件可见 · 单击选择，双击聚焦
      </div>
    </div>
  )
}
