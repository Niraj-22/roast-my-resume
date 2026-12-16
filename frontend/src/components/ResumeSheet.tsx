import { useEffect, useMemo, useRef } from 'react'
import { locate, type Rect } from '../lib/locate'
import type { ResumePage } from '../lib/resume'
import styles from './sheet.module.css'

export interface Mark {
  /** The words to underline. */
  phrase: string
  /** Shown beside the line, to match a numbered item elsewhere. */
  number?: number
  isActive?: boolean
}

interface Props {
  pages: ResumePage[]
  marks?: Mark[]
  /** A blue line travels down the page. */
  isReading?: boolean
  label: string
  className?: string
}

/** A pencil stroke under one line: never quite straight, and the same every time. */
function stroke({ x, y, width, height }: Rect, seed: number): string {
  const base = y + height * 1.08
  const wobble = (n: number) => Math.sin(seed * 12.9 + n * 4.7) * 1.1
  const steps = Math.max(2, Math.round(width / 70))
  let path = `M${x - 2} ${base + wobble(0)}`
  for (let i = 1; i <= steps; i++) {
    const end = x - 2 + ((width + 4) * i) / steps
    const middle = end - width / steps / 2
    path += ` Q${middle} ${base + wobble(i) * 1.8} ${end} ${base + wobble(i + 9)}`
  }
  return path
}

export function ResumeSheet({ pages, marks = [], isReading = false, label, className = '' }: Props) {
  const active = useRef<SVGGElement>(null)
  const spots = useMemo(
    () => marks.flatMap((mark) => {
      const spot = locate(pages, mark.phrase)
      return spot ? [{ ...mark, ...spot }] : []
    }),
    [pages, marks],
  )
  const activePhrase = spots.find((s) => s.isActive)?.phrase

  // Keep the line being talked about in view, inside the sheet's own scroller only.
  useEffect(() => {
    const line = active.current
    const scroller = line?.closest<HTMLElement>('[data-sheet-scroller]')
    if (!line || !scroller || scroller.scrollHeight <= scroller.clientHeight) return
    const offset = line.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    scroller.scrollBy({ top: offset - scroller.clientHeight / 3, behavior: 'smooth' })
  }, [activePhrase])

  return (
    <div className={`${styles.stack} ${className}`} role="img" aria-label={label}>
      {pages.map((page, i) => (
        <div key={page.url} className={styles.sheet}>
          <img src={page.url} alt="" width={page.width} height={page.height} />
          <svg viewBox={`0 0 ${page.width} ${page.height}`} aria-hidden="true">
            {spots
              .filter((spot) => spot.page === i)
              .map((spot, n) => (
                <g key={spot.phrase} ref={spot.isActive ? active : undefined} data-active={spot.isActive || undefined}>
                  {spot.rects.map((rect) => (
                    <rect key={rect.y} className={styles.wash} {...rect} x={rect.x - 2} width={rect.width + 4} rx="2" />
                  ))}
                  {spot.rects.map((rect, line) => (
                    <path key={rect.y} className={styles.stroke} d={stroke(rect, n + line)} pathLength="1" />
                  ))}
                  {spot.number && (
                    <g transform={`translate(${Math.max(12, spot.rects[0].x - 26)} ${spot.rects[0].y + spot.rects[0].height / 2})`}>
                      <circle className={styles.badge} r="9" />
                      <text className={styles.number} textAnchor="middle" dy="3.6">
                        {spot.number}
                      </text>
                    </g>
                  )}
                </g>
              ))}
          </svg>
          {isReading && i === 0 && <div className={styles.reader} />}
        </div>
      ))}
    </div>
  )
}
