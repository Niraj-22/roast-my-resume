import { useEffect, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Desk } from '../../components/Desk'
import { ResumeSheet } from '../../components/ResumeSheet'
import type { ResumePage } from '../../lib/resume'
import styles from './stage.module.css'

const STATUS = [
  'Sharpening the pencil.',
  'Reading your bullet points. Twice.',
  'Counting the numbers in your resume.',
  'Looking for a nicer word than “spearheaded”.',
  'Trying the closer out loud.',
]
const SLOW = 'Tough material. Still writing.'

export function Loading({ pages, onCancel }: { pages: ResumePage[] | null; onCancel: () => void }) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => s + 1), 1900)
    return () => clearInterval(timer)
  }, [])

  return (
    <Desk
      onHome={onCancel}
      sheet={pages && <ResumeSheet pages={pages} isReading label="Your resume, being read" />}
      bar={<Button label="Cancel" variant="secondary" size="lg" onClick={onCancel} />}
    >
      <h1 className={styles.status} tabIndex={-1} role="status">
        {STATUS[step] ?? SLOW}
      </h1>
    </Desk>
  )
}
