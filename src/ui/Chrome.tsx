import { Component, type ReactNode } from 'react'
import { useStore } from '../store'
import { buildParts } from '../model/parts'

export function Header() {
  const set = useStore((s) => s.set)
  return (
    <header className="header">
      <div className="brand">
        <svg viewBox="0 0 64 64" className="logo" aria-hidden>
          <path d="M32 4l5 18 21 14v6l-21-6-2 14 8 6v4l-11-3-11 3v-4l8-6-2-14-21 6v-6l21-14z" fill="currentColor" />
        </svg>
        <div>
          <h1>F-22 Raptor</h1>
          <div className="sub">猛禽 · 三维结构观察台</div>
        </div>
      </div>
      <div className="dims">
        <Dim v="18.9 m" k="公开机长" />
        <Dim v="13.6 m" k="公开翼展" />
        <Dim v="5.1 m" k="公开机高" />
        <Dim v={String(buildParts().length)} k="可选部件" />
      </div>
      <div className="head-actions">
        <button className="btn" onClick={() => set({ modal: 'help' })}>
          操作说明
        </button>
        <button className="btn" onClick={() => set({ modal: 'about' })}>
          资料
        </button>
      </div>
    </header>
  )
}

function Dim({ v, k }: { v: string; k: string }) {
  return (
    <div className="dim">
      <div className="dv">{v}</div>
      <div className="dk">{k}</div>
    </div>
  )
}

export function Modal() {
  const modal = useStore((s) => s.modal)
  const set = useStore((s) => s.set)
  if (!modal) return null
  return (
    <div className="modal-bg" onClick={() => set({ modal: null })}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={() => set({ modal: null })} aria-label="关闭">
          ×
        </button>
        {modal === 'help' ? <Help /> : <About />}
      </div>
    </div>
  )
}

function Help() {
  return (
    <>
      <h2>操作说明</h2>
      <table className="kbd-table">
        <tbody>
          <tr><td>左键拖动 / 单指拖动</td><td>旋转视角</td></tr>
          <tr><td>滚轮 / 双指捏合</td><td>缩放</td></tr>
          <tr><td>右键拖动 / 双指拖动</td><td>平移</td></tr>
          <tr><td>单击部件</td><td>选中并在右侧显示介绍</td></tr>
          <tr><td>双击部件</td><td>自动聚焦到该部件</td></tr>
          <tr><td>单击空白处 / Esc</td><td>取消选择</td></tr>
          <tr><td><kbd>空格</kbd></td><td>展开 / 合拢（播放中为暂停）</td></tr>
          <tr><td><kbd>R</kbd></td><td>复原：合拢、显示全部、回到立体视角</td></tr>
          <tr><td><kbd>1</kbd>–<kbd>8</kbd></td><td>切换视角：立体、俯视、正面、左侧、右侧、后方、底部、全景适配</td></tr>
          <tr><td><kbd>H</kbd> / <kbd>T</kbd> / <kbd>F</kbd></td><td>隐藏 / 透明化 / 聚焦当前选中部件</td></tr>
        </tbody>
      </table>
      <p className="muted">进度条可以双向拖动到任意位置。部件位移只由进度决定，反复拖动不会累积误差。</p>
    </>
  )
}

function About() {
  return (
    <>
      <h2>资料与说明</h2>
      <h3>模型来源</h3>
      <p>整机外形由本项目代码程序化生成：机身截面按站位插值放样，机翼、尾翼按公开的平面几何角度生成 NACA 对称翼型实体。未使用第三方模型文件，因此不涉及模型授权问题。</p>
      <h3>依据与精度</h3>
      <ul>
        <li>尺寸：机长约 18.9 m、翼展约 13.56 m、机高约 5.08 m（公开资料）。</li>
        <li>几何：主翼前缘后掠 42°、后缘前掠 17°、下反约 3.25°；垂尾外倾约 28°（公开资料）。</li>
        <li>截面形状、舵面分块比例等为依据照片与三视图的估计。</li>
      </ul>
      <h3>教学简化</h3>
      <p>雷达、座舱、油箱、发动机内部、武器舱、航炮与起落架为教学示意模型，用来说明位置关系与工作原理，不代表真实工程 CAD 数据或真实内部布置。</p>
      <h3>技术栈</h3>
      <p>React 18 · TypeScript · Three.js · React Three Fiber · drei · Zustand · Vite。</p>
    </>
  )
}

export function Loading() {
  const ready = useStore((s) => s.ready)
  return (
    <div className={`loading${ready ? ' done' : ''}`} aria-hidden={ready}>
      <div className="spinner" />
      <div>正在生成三维模型…</div>
    </div>
  )
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error) return <ErrorPanel message={`三维场景出错：${this.state.error.message}`} />
    return this.props.children
  }
}

export function ErrorPanel({ message }: { message: string }) {
  return (
    <div className="error-panel">
      <strong>无法显示三维模型</strong>
      <p>{message}</p>
      <p className="muted">请确认浏览器已开启硬件加速并支持 WebGL，然后刷新页面。</p>
      <button className="btn" onClick={() => location.reload()}>
        刷新重试
      </button>
    </div>
  )
}
