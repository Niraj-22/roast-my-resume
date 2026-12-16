import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import demo from './demo.json'
import { Landing } from './features/landing/Landing'
import { Report } from './features/report/Report'
import { Loading } from './features/stage/Loading'
import { Stage } from './features/stage/Stage'
import { ApiError, roastResume } from './lib/api'
import { roastClips, sampleClips } from './lib/clips'
import type { Level, Report as ReportData } from './lib/types'
import { useResume } from './lib/useResume'

type View = 'landing' | 'loading' | 'stage' | 'report'
interface Saved {
  report: ReportData
  level: Level
  isSample: boolean
}

const KEY = 'roast'

/** The report lives only in this tab. A refresh keeps it; closing the tab deletes it. */
function load(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}
function save(saved: Saved | null) {
  try {
    if (saved) sessionStorage.setItem(KEY, JSON.stringify(saved))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Private browsing can refuse storage. The report still works until a refresh.
  }
}

export default function App() {
  const [saved, setSaved] = useState<Saved | null>(load)
  const [view, setView] = useState<View>(saved ? 'report' : 'landing')
  const [draft, setDraft] = useState<{ file: File; level: Level } | null>(null)
  const [problem, setProblem] = useState<ApiError | null>(null)
  const request = useRef<AbortController>(null)
  const firstView = useRef(true)

  // Announce each new screen by moving focus to its heading.
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    window.scrollTo(0, 0)
    document.querySelector('h1')?.focus()
  }, [view])

  const home = useCallback(() => {
    request.current?.abort()
    save(null)
    setSaved(null)
    setView('landing')
  }, [])

  // The browser's Back button returns to the start instead of leaving the site.
  useEffect(() => {
    window.addEventListener('popstate', home)
    return () => window.removeEventListener('popstate', home)
  }, [home])

  function leaveLanding(next: View) {
    setProblem(null)
    if (!history.state?.inside) history.pushState({ inside: true }, '')
    setView(next)
  }

  function perform(next: Saved) {
    save(next)
    setSaved(next)
  }

  async function roast(file: File, level: Level) {
    const controller = new AbortController()
    request.current = controller
    setDraft({ file, level })
    leaveLanding('loading')
    try {
      const report = await roastResume(file, level, controller.signal)
      perform({ report, level, isSample: false })
      setView('stage')
    } catch (error) {
      if (controller.signal.aborted) return
      setProblem(error instanceof ApiError ? error : new ApiError('unknown', 'Something went wrong. Try again.'))
      setView('landing')
    }
  }

  function sample() {
    perform({ report: demo, level: 'spicy', isSample: true })
    leaveLanding('stage')
  }

  const clips = useMemo(
    () => (saved?.isSample ? sampleClips : saved ? roastClips(saved.report, saved.level) : undefined),
    [saved],
  )
  // The file itself is never stored, so after a refresh the report simply has no picture beside it.
  const pages = useResume(saved?.isSample ? 'sample' : (draft?.file ?? null))
  const finish = useCallback(() => setView('report'), [])

  if (view === 'loading') return <Loading pages={pages} onCancel={home} />
  if (view === 'stage' && saved)
    return <Stage lines={saved.report.roast} clips={clips} pages={pages} isSample={saved.isSample} onDone={finish} onHome={home} />
  if (view === 'report' && saved)
    return <Report report={saved.report} pages={pages} isSample={saved.isSample} onReplay={() => setView('stage')} onRestart={home} />
  return <Landing initial={draft} problem={problem} onRoast={roast} onSample={sample} />
}
