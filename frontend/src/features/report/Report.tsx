import { useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { Blanks } from '../../components/Blanks'
import type { Report as ReportData, Scores } from '../../lib/types'
import styles from './report.module.css'

const PARTS: { key: keyof Scores; label: string; meaning: string }[] = [
  { key: 'clarity', label: 'Clarity', meaning: 'Can a stranger tell what you did?' },
  { key: 'impact', label: 'Impact', meaning: 'Do your bullets show scale and results?' },
  { key: 'skills', label: 'Skills', meaning: 'Are they relevant and backed up?' },
  { key: 'format', label: 'Format', meaning: 'Are the sections, length and bullets easy to scan?' },
]

function reaction(total: number): string {
  if (total < 45) return 'The room went quiet.'
  if (total < 65) return 'Polite applause.'
  if (total < 85) return 'A solid set.'
  return 'Standing ovation.'
}

interface Props {
  report: ReportData
  isSample: boolean
  onReplay: () => void
  onRestart: () => void
}

export function Report({ report, isSample, onReplay, onRestart }: Props) {
  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div className={styles.verdict}>
          <h1 tabIndex={-1}>{reaction(report.total)}</h1>
          <p className={styles.headline}>{report.headline}</p>
          {isSample && <p className={styles.quiet}>This is a sample. The resume is made up, the roast is real.</p>}
          {report.truncated && (
            <p className={styles.quiet}>Your resume was long, so we only read the first 7,000 characters.</p>
          )}
        </div>
        <p className={styles.score}>
          <span className={styles.total}>{report.total}</span>
          <span className={styles.outOf}>out of 100</span>
        </p>
      </header>

      <section aria-labelledby="parts">
        <h2 id="parts">Where the points went</h2>
        <ul className={styles.parts}>
          {PARTS.map(({ key, label, meaning }) => (
            <li key={key}>
              <ProgressBar
                label={label}
                value={report.scores[key]}
                max={25}
                hasValueLabel
                formatValueLabel={(value) => `${value} of 25`}
              />
              <p className={styles.quiet}>{meaning}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="fixes">
        <h2 id="fixes">{report.fixes.length ? 'Fix these first' : 'No rewrites this time'}</h2>
        {report.fixes.length ? (
          <>
            <p className={styles.intro}>
              Fill in the <Blanks text="[highlighted gaps]" /> with your real numbers. We don’t make them up.
            </p>
            <ol className={styles.fixes}>
              {report.fixes.map((fix) => (
                <li key={fix.before}>
                  <p className={styles.before}>{fix.before}</p>
                  <p className={styles.after}>
                    <Blanks text={fix.after} />
                  </p>
                  <p className={styles.quiet}>{fix.why}</p>
                  <CopyButton text={fix.after} />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className={styles.intro}>We didn’t find a bullet we could improve without inventing something.</p>
        )}
      </section>

      <section aria-labelledby="transcript">
        <h2 id="transcript">The set, in full</h2>
        <ol className={styles.transcript}>
          {report.roast.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>

      <footer className={styles.actions}>
        <Button
          label={isSample ? 'Roast my resume' : 'Roast another resume'}
          variant="primary"
          size="lg"
          onClick={onRestart}
        />
        <Button label="Watch it again" variant="secondary" size="lg" onClick={onReplay} />
      </footer>
    </main>
  )
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy rewrite')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('Copied')
    } catch {
      setLabel('Select the text to copy it')
    }
    setTimeout(() => setLabel('Copy rewrite'), 2000)
  }
  return <Button label={label} variant="secondary" onClick={copy} className={styles.copy} />
}
