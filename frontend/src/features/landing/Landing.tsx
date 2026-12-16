import { useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { FileInput } from '@astryxdesign/core/FileInput'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Mic } from '../../figures/Mic'
import styles from './landing.module.css'

export type Level = 'mild' | 'spicy' | 'brutal'

const MAX_BYTES = 2 * 1024 * 1024
const HEAT: Record<Level, string> = { mild: 'Mild', spicy: 'Spicy', brutal: 'Brutal' }

interface Props {
  onRoast: (file: File, level: Level) => void
  onSample: () => void
  notice?: string
}

export function Landing({ onRoast, onSample, notice }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [level, setLevel] = useState<Level>('spicy')
  const [error, setError] = useState('')

  function choose(next: File | File[] | null) {
    const picked = Array.isArray(next) ? (next[0] ?? null) : next
    setFile(picked)
    setError(picked && picked.size > MAX_BYTES ? 'That PDF is over 2 MB. Export a smaller version.' : '')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return setError('Choose a PDF first.')
    if (!error) onRoast(file, level)
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <span className={styles.wordmark}>Roast My Resume</span>
        <div className={styles.beam} aria-hidden="true" />
        <div className={styles.pitch}>
          <h1>Your resume is up next.</h1>
          <p>An AI comedian roasts it out loud, then shows you the fixes.</p>
        </div>
        <Mic className={styles.mic} />

        <form className={styles.edge} onSubmit={submit} noValidate>
          <FileInput
            label="Your resume"
            description="PDF, 1 or 2 pages, up to 2 MB"
            placeholder="Choose a PDF or drop it here"
            accept="application/pdf,.pdf"
            value={file}
            onChange={choose}
            status={error ? { type: 'error', message: error } : undefined}
            width="100%"
          />
          <div className={styles.heat}>
            <span className={styles.label} aria-hidden="true">
              How hard should it hit?
            </span>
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
          <div className={styles.actions}>
            <Button label="Roast my resume" variant="primary" size="lg" type="submit" width="100%" />
            <Button label="Watch a sample roast" variant="ghost" size="md" onClick={onSample} width="100%" />
          </div>
          <p className={styles.privacy} role="status">
            {notice ||
              'Contact details come out first, then a third-party AI reads the rest. We never store your resume.'}
          </p>
        </form>
      </header>

      <main>
        <section className={styles.sample}>
          <blockquote>
            <p>“Various backend tasks” reads like a vague horoscope for developers.</p>
          </blockquote>
          <div className={styles.rewrite}>
            <h2>Then it fixes the line it just mocked.</h2>
            <dl>
              <dt>On the resume</dt>
              <dd className={styles.before}>Responsible for various backend tasks in Python and Django</dd>
              <dt>The rewrite</dt>
              <dd className={styles.after}>
                Built <mark>[add number]</mark> backend features in Python and Django, which led to{' '}
                <mark>[add result]</mark>
              </dd>
            </dl>
          </div>
        </section>

        <section className={styles.honest}>
          <h2>It won’t lie for you.</h2>
          <div className={styles.rejected}>
            <p>
              The resume said <q>Worked on spreadsheets when needed</q>.
            </p>
            <p className={styles.struck}>
              <s>Created and maintained spreadsheets for tracking inventory</s>
            </p>
            <p>
              Nobody mentioned inventory, so our checks threw it out. Missing facts become blanks for you to fill.
            </p>
          </div>
        </section>

        <section className={styles.privacyTable}>
          <h2>Where your resume goes.</h2>
          <table>
            <tbody>
              <tr>
                <th scope="row">Removed first</th>
                <td>Emails, phone numbers, links, and your name and college when we spot them</td>
              </tr>
              <tr>
                <th scope="row">Sent to a third-party AI</th>
                <td>The rest of the text</td>
              </tr>
              <tr>
                <th scope="row">Kept by us</th>
                <td>The heat level, the score and one joke</td>
              </tr>
              <tr>
                <th scope="row">Seen by others</th>
                <td>Nothing, unless you press Share</td>
              </tr>
            </tbody>
          </table>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.wordmark}>Roast My Resume</span>
        <p>The jokes come from an AI. Check every rewrite before you send it to a real recruiter.</p>
      </footer>
    </div>
  )
}
