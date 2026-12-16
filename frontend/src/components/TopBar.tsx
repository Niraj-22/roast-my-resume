import type { ReactNode } from 'react'
import styles from './topbar.module.css'

export function TopBar({ children, onHome }: { children?: ReactNode; onHome?: () => void }) {
  const name = 'Roast My Resume'
  return (
    <div className={styles.bar}>
      {onHome ? (
        <button type="button" className={styles.wordmark} onClick={onHome}>
          {name}
        </button>
      ) : (
        <span className={styles.wordmark}>{name}</span>
      )}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  )
}
