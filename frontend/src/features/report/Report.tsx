import { useMemo, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { Tab, TabList } from '@astryxdesign/core/TabList'
import { Blanks } from '../../components/Blanks'
import { CopyButton } from '../../components/CopyButton'
import { ResumeSheet, type Mark } from '../../components/ResumeSheet'
import { TopBar } from '../../components/TopBar'
import { phraseFor } from '../../lib/locate'
import type { ResumePage } from '../../lib/resume'
import type { Report as ReportData, Scores } from '../../lib/types'
import { Share } from '../share/Share'
import styles from './report.module.css'

const PARTS: { key: keyof Scores; label: string }[] = [
  { key: 'clarity', label: 'Clarity' },
  { key: 'impact', label: 'Impact' },
  { key: 'skills', label: 'Skills' },
  { key: 'format', label: 'Format' },
]

function reaction(total: number): string {
  if (total < 45) return 'The room went quiet.'
  if (total < 65) return 'Polite applause.'
  if (total < 85) return 'A solid set.'
  return 'Standing ovation.'
}

type View = 'fixes' | 'jokes' | 'share'

interface Props {
  report: ReportData
  pages: ResumePage[] | null
  isSample: boolean
  onReplay: () => void
  onRestart: () => void
}

export function Report({ report, pages, isSample, onReplay, onRestart }: Props) {
  const [view, setView] = useState<View>('fixes')
  const [active, setActive] = useState(0)

  const marks = useMemo<Mark[]>(() => {
    if (view === 'fixes') return report.fixes.map((fix, i) => ({ phrase: fix.before, number: i + 1, isActive: i === active }))
    if (view === 'share' || !pages) return []
    const phrases = new Set(report.roast.map((joke) => phraseFor(pages, joke)))
    return [...phrases].filter((phrase) => phrase !== null).map((phrase) => ({ phrase }))
  }, [view, report, pages, active])

  return (
    <div className={styles.page}>
      <TopBar onHome={onRestart}>
        <Button label={isSample ? 'Roast my resume' : 'New roast'} variant="primary" onClick={onRestart} />
      </TopBar>

      <main>
        <header className={`${styles.summary} on-blue`}>
          <p className={styles.score}>
            <span className={styles.total}>{report.total}</span>
            <span className={styles.outOf}>out of 100</span>
          </p>
          <div className={styles.verdict}>
            <h1 tabIndex={-1}>{reaction(report.total)}</h1>
            <p className={styles.headline}>{report.headline}</p>
            {isSample && <p className={styles.aside}>This is a sample. The resume is made up, the roast is real.</p>}
            {report.truncated && (
              <p className={styles.aside}>Your resume was long, so we only read the first 7,000 characters.</p>
            )}
          </div>
          <div className={styles.parts}>
            {PARTS.map(({ key, label }) => (
              <ProgressBar
                key={key}
                label={label}
                value={report.scores[key]}
                max={25}
                hasValueLabel
                formatValueLabel={(value) => `${value} of 25`}
              />
            ))}
          </div>
        </header>

        <div className={styles.body} data-alone={!pages || undefined}>
          {pages && (
            <div className={styles.sheet} data-sheet-scroller>
              <ResumeSheet pages={pages} marks={marks} label="The resume, with the lines below marked on it" />
            </div>
          )}

          <div className={styles.work}>
            <TabList value={view} onChange={(next) => setView(next as View)} size="lg" hasDivider role="tablist">
              <Tab value="fixes" label={`Fixes (${report.fixes.length})`} panelId="panel" />
              <Tab value="jokes" label="The jokes" panelId="panel" />
              {report.id && <Tab value="share" label="Share" panelId="panel" />}
            </TabList>

            <div id="panel" role="tabpanel" className={styles.panel}>
              {view === 'fixes' && (
                <>
                  <p className={styles.intro}>
                    {report.fixes.length ? (
                      <>
                        Fill the <Blanks text="[gaps]" /> with your real numbers. We don’t make them up.
                      </>
                    ) : (
                      'No rewrites this time. We didn’t find a bullet we could improve without inventing something.'
                    )}
                  </p>
                  <ol className={styles.fixes}>
                    {report.fixes.map((fix, i) => (
                      <li
                        key={fix.before}
                        data-active={(pages && i === active) || undefined}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                      >
                        <p className={styles.before}>{fix.before}</p>
                        <p className={styles.after}>
                          <Blanks text={fix.after} />
                        </p>
                        <p className={styles.why}>{fix.why}</p>
                        <CopyButton text={fix.after} label="Copy rewrite" className={styles.copy} />
                      </li>
                    ))}
                  </ol>
                </>
              )}

              {view === 'jokes' && (
                <>
                  <ol className={styles.jokes}>
                    {report.roast.map((joke) => (
                      <li key={joke}>{joke}</li>
                    ))}
                  </ol>
                  <Button label="Play the set again" variant="secondary" size="lg" onClick={onReplay} />
                </>
              )}

              {view === 'share' && report.id && (
                <Share id={report.id} total={report.total} headline={report.headline} />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
