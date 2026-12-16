import type { ReactNode } from 'react'
import { Mic, type MicRef } from '../figures/Mic'
import styles from './desk.module.css'
import { TopBar } from './TopBar'

interface Props {
  /** The resume, when there is one to show. */
  sheet?: ReactNode
  children: ReactNode
  /** Sits in the blue bar along the bottom. */
  bar: ReactNode
  mic?: React.Ref<MicRef>
  onHome: () => void
}

/** The working screen: the resume on one side, the comedian's words on the other, controls below. */
export function Desk({ sheet, children, bar, mic, onHome }: Props) {
  return (
    <div className={styles.screen}>
      <TopBar onHome={onHome} />
      <main className={styles.body} data-alone={!sheet || undefined}>
        {sheet && (
          <div className={styles.sheet} data-sheet-scroller>
            {sheet}
          </div>
        )}
        <div className={styles.words}>{children}</div>
      </main>
      <div className={`${styles.bar} on-blue`}>
        <Mic className={styles.mic} ref={mic} />
        {bar}
      </div>
    </div>
  )
}
