import { useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { CopyButton } from '../../components/CopyButton'
import { ApiError, shareRoast } from '../../lib/api'
import styles from './share.module.css'

const KEY = 'shared'

function wasShared(id: string): boolean {
  try {
    return sessionStorage.getItem(KEY) === id
  } catch {
    return false
  }
}

interface Props {
  id: string
  total: number
  headline: string
}

/** Two steps on purpose: see exactly what becomes public, then agree to it. */
export function Share({ id, total, headline }: Props) {
  const [shared, setShared] = useState(() => wasShared(id))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const link = `${location.origin}/r/${id}`

  async function publish() {
    setBusy(true)
    setProblem('')
    try {
      await shareRoast(id)
      setShared(true)
      try {
        sessionStorage.setItem(KEY, id)
      } catch {
        // Without storage the card is still public, this tab just forgets after a refresh.
      }
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.share} aria-labelledby="share">
      <div className={styles.copy}>
        <h2 id="share">{shared ? 'Your card is live' : 'Share the damage'}</h2>
        {shared ? (
          <>
            <p role="status">Anyone with this link can see your card.</p>
            <p className={styles.link}>{link}</p>
            <div className={styles.actions}>
              <CopyButton text={link} label="Copy link" variant="primary" />
              <Button
                label="Post on LinkedIn"
                variant="secondary"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`}
                target="_blank"
                rel="noopener noreferrer"
              />
              <Button
                label="Send on WhatsApp"
                variant="secondary"
                href={`https://wa.me/?text=${encodeURIComponent(`${headline} ${link}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              />
            </div>
          </>
        ) : (
          <>
            <p>
              This card is all anyone will see: your score, the heat level and one joke. Your resume, the fixes and the
              rest of the set stay private. Once it’s public, you can’t take it back.
            </p>
            <div className={styles.actions}>
              <Button label="Make this card public" variant="primary" size="lg" isLoading={busy} onClick={publish} />
            </div>
            {problem && (
              <p className={styles.problem} role="alert">
                {problem}
              </p>
            )}
          </>
        )}
      </div>
      <figure className={styles.card} aria-label="Preview of your card">
        <p className={styles.joke}>{headline}</p>
        <p className={styles.score}>
          <strong>{total}</strong> out of 100
        </p>
      </figure>
    </section>
  )
}
