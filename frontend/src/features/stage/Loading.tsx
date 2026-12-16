import { useEffect, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Mic } from '../../figures/Mic'
import styles from './stage.module.css'

const STATUS = [
  'Dimming the house lights.',
  'Reading your bullet points. Twice.',
  'Counting the numbers in your resume.',
  'Asking the front row to sign a waiver.',
  'Looking for a nicer word than “spearheaded”.',
]
const SLOW = 'Tough material. Still writing.'

export function Loading({ onCancel }: { onCancel: () => void }) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => s + 1), 1900)
    return () => clearInterval(timer)
  }, [])

  return (
    <main className={styles.stage} data-lights="low">
      <div className={styles.beam} aria-hidden="true" />
      <div className={styles.words}>
        <h1 className={styles.status} tabIndex={-1} role="status">
          {STATUS[step] ?? SLOW}
        </h1>
      </div>
      <Mic className={styles.mic} />
      <div className={styles.controls}>
        <Button label="Cancel" variant="ghost" size="lg" onClick={onCancel} />
      </div>
    </main>
  )
}
