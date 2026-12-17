import { useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { FileInput } from '@astryxdesign/core/FileInput'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Blanks } from '../../components/Blanks'
import demo from '../../demo.json'
import { ResumeSheet, type Mark } from '../../components/ResumeSheet'
import { TopBar } from '../../components/TopBar'
import type { ApiError } from '../../lib/api'
import type { Level } from '../../lib/types'
import sample from '../../sample-resume.json'
import styles from './landing.module.css'

const MAX_BYTES = 2 * 1024 * 1024
const HEAT: Record<Level, string> = { mild: 'Mild', spicy: 'Spicy', brutal: 'Brutal' }

// Problems with the PDF itself belong on the file field. The rest are ours to own.
const FILE_PROBLEMS = new Set(['not_pdf', 'too_large', 'encrypted', 'broken', 'too_many_pages', 'no_text'])

// The sample's own jokes, each pinned to the line it is about.
const NOTES = [
  { phrase: 'Hardworking and passionate team player', joke: demo.roast[0], top: 17.5 },
  { phrase: 'Responsible for various office tasks', joke: demo.roast[1], top: 35.2 },
  { phrase: 'internet, email, communication', joke: demo.roast[4], top: 52 },
]
const MARKS: Mark[] = NOTES.map(({ phrase }) => ({ phrase }))

interface Props {
  /** What was submitted last time, kept so a failed roast doesn't lose it. */
  initial?: { file: File; level: Level } | null
  problem?: ApiError | null
  onRoast: (file: File, level: Level) => void
  onSample: () => void
}

export function Landing({ initial, problem, onRoast, onSample }: Props) {
  const [file, setFile] = useState<File | null>(initial?.file ?? null)
  const [level, setLevel] = useState<Level>(initial?.level ?? 'spicy')
  const aboutFile = problem && FILE_PROBLEMS.has(problem.code)
  const [error, setError] = useState(aboutFile ? problem.message : '')

  function choose(next: File | File[] | null) {
    const picked = Array.isArray(next) ? (next[0] ?? null) : next
    setFile(picked)
    setError(picked && picked.size > MAX_BYTES ? 'That PDF is over 2 MB. Export a smaller version.' : '')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return setError('Choose a PDF first.')
    if (file.size <= MAX_BYTES) onRoast(file, level)
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.side}>
          <TopBar />
          <div className={styles.pitch}>
            <h1 tabIndex={-1}>A comedian marks up your resume.</h1>
            <p>Hear five jokes about it, then fix every line they landed on.</p>
          </div>

          <form className={styles.form} onSubmit={submit} noValidate>
            <FileInput
              label="Your resume"
              description="PDF, 1 or 2 pages, up to 2 MB"
              placeholder="Choose a PDF or drop it here"
              mode="dropzone"
              accept="application/pdf,.pdf"
              value={file}
              onChange={choose}
              status={error ? { type: 'error', message: error } : undefined}
              width="100%"
            />
            <div className={styles.heat}>
              <span aria-hidden="true">How hard should it hit?</span>
              <SegmentedControl
                label="How hard should it hit?"
                value={level}
                onChange={(value) => setLevel(value as Level)}
                layout="fill"
              >
                {Object.entries(HEAT).map(([value, label]) => (
                  <SegmentedControlItem key={value} value={value} label={label} />
                ))}
              </SegmentedControl>
            </div>
            {problem && !aboutFile && (
              <p className={styles.problem} role="alert">
                {problem.message} The sample roast always works.
              </p>
            )}
            <div className={styles.actions}>
              <Button label="Roast my resume" variant="primary" size="lg" type="submit" />
              <Button label="Watch a sample roast" variant="ghost" size="lg" onClick={onSample} />
            </div>
            <p className={styles.small}>
              Contact details come out first, then a third-party AI reads the rest. We never store your resume.
            </p>
          </form>
        </div>

        <div className={styles.desk}>
          <div className={styles.example}>
            <ResumeSheet pages={sample} marks={MARKS} label="A sample resume with three lines underlined in blue" />
            {NOTES.map(({ joke, top }) => (
              <p key={joke} className={styles.note} style={{ top: `${top}%` }}>
                {joke}
              </p>
            ))}
          </div>
        </div>
      </header>

      <main>
        <section className={styles.fixes}>
          <div className={styles.intro}>
            <h2>Every joke has a way out.</h2>
            <p>
              Weak lines come back rewritten, with <Blanks text="[gaps]" /> where only you know the number.
            </p>
          </div>
          <table>
            <thead>
              <tr>
                <th scope="col">Your line</th>
                <th scope="col">The rewrite</th>
              </tr>
            </thead>
            <tbody>
              {demo.fixes.slice(0, 3).map((fix) => (
                <tr key={fix.before}>
                  <td>{fix.before}</td>
                  <td>
                    <Blanks text={fix.after} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={styles.honest}>
          <h2>It won’t invent a career for you.</h2>
          <div className={styles.rejected}>
            <p>
              The resume said <q>Worked on spreadsheets when needed</q>. The AI tried this:
            </p>
            <p className={styles.struck}>
              <s>Created and maintained spreadsheets for tracking inventory</s>
            </p>
            <p>Nobody mentioned inventory, so our checks threw it out before anyone saw it.</p>
          </div>
        </section>

        <section className={styles.route}>
          <h2>Where your resume goes</h2>
          <ol>
            <li>
              <h3>Your browser</h3>
              <p>The marked-up page is drawn on your own device.</p>
            </li>
            <li>
              <h3>Our server</h3>
              <p>Contact details come out, and your name and college when we spot them.</p>
            </li>
            <li>
              <h3>A third-party AI</h3>
              <p>It reads what’s left and writes the set.</p>
            </li>
            <li>
              <h3>Nowhere else</h3>
              <p>We keep the heat level, the score and one joke. Sharing is up to you.</p>
            </li>
          </ol>
        </section>
      </main>

      <footer className={`${styles.footer} on-blue`}>
        <p className={styles.last}>Go on. It can’t be worse than the interview.</p>
        <Button label="Choose a resume" variant="primary" size="lg" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
        <p className={styles.small}>The jokes come from an AI. Check every rewrite before you send it to a real recruiter.</p>
        <p className={styles.small}>
          Built by{' '}
          <a href="https://niraj-chordia.vercel.app/" target="_blank" rel="noopener noreferrer">
            Niraj Chordia
          </a>
        </p>
      </footer>
    </div>
  )
}
