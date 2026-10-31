import { useEffect } from 'react'
import { Scene } from './scene/Scene'
import { ControlBar, StageOverlay, ViewBar } from './ui/Controls'
import { SidePanel } from './ui/SidePanel'
import { ErrorBoundary, ErrorPanel, Header, Loading, Modal, webglAvailable } from './ui/Chrome'
import { useStore, VIEWS } from './store'

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return
      const s = useStore.getState()
      if (e.key === ' ') {
        e.preventDefault()
        if (s.playing) s.togglePause()
        else s.toggleExplode()
      } else if (e.key === 'r' || e.key === 'R') s.reset()
      else if (e.key === 'Escape') s.modal ? s.set({ modal: null }) : s.select(null)
      else if (/^[1-8]$/.test(e.key)) s.setView(VIEWS[Number(e.key) - 1].key)
      else if (s.selectedId && (e.key === 'h' || e.key === 'H')) s.toggleHidden(s.selectedId)
      else if (s.selectedId && (e.key === 't' || e.key === 'T')) s.toggleGhost(s.selectedId)
      else if (s.selectedId && (e.key === 'f' || e.key === 'F')) s.focusPart(s.selectedId)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  useShortcuts()
  const gl = webglAvailable()
  return (
    <div className="app">
      <Header />
      <div className="notice">外观为程序化精细建模（按公开三视图比例与几何角度近似）；内部结构为教学示意，不代表真实工程 CAD 数据。</div>
      <main className="main">
        <section className="stage">
          <ViewBar />
          <div className="viewport">
            {gl ? (
              <ErrorBoundary>
                <Scene />
                <StageOverlay />
                <Loading />
              </ErrorBoundary>
            ) : (
              <ErrorPanel message="当前浏览器不支持 WebGL。" />
            )}
          </div>
          <ControlBar />
        </section>
        <SidePanel />
      </main>
      <Modal />
    </div>
  )
}
