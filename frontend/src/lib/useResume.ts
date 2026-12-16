import { useEffect, useState } from 'react'
import { drawResume, type ResumePage, type ResumeSource } from './resume'

/** The pages of a resume, or null while drawing, when there's no file, or if it can't be drawn. */
export function useResume(source: ResumeSource | null): ResumePage[] | null {
  const [result, setResult] = useState<{ source: ResumeSource; pages: ResumePage[] } | null>(null)
  useEffect(() => {
    if (!source) return
    let current = true
    drawResume(source).then(
      (pages) => current && setResult({ source, pages }),
      () => {}, // the picture is a bonus: everything works without it
    )
    return () => {
      current = false
    }
  }, [source])
  return result && result.source === source ? result.pages : null
}
