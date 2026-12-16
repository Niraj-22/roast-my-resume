import { useEffect, useRef, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Mic, type MicRef } from '../../figures/Mic'
import type { ClipLoader } from '../../lib/clips'
import { createShow, type Show, type ShowState } from '../../lib/show'
import { browserSpeaker, clipSpeaker, type Speaker } from '../../lib/speakers'
import styles from './stage.module.css'

interface Props {
  lines: string[]
  /** Recordings of the lines, if there are any. */
  clips?: ClipLoader
  isSample: boolean
  onDone: () => void
}

/** Best voice first: the recording, then whatever the browser has. */
function findSpeakers(clips?: ClipLoader): Speaker[] {
  const speakers: Speaker[] = []
  if (clips) {
    clips(0).catch(() => {}) // start loading now, so the first joke begins on the tap
    speakers.push(clipSpeaker(clips, new Audio()))
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices() // Chrome only starts loading its voices when first asked
    speakers.push(browserSpeaker(window.speechSynthesis))
  }
  return speakers
}

export function Stage({ lines, clips, isSample, onDone }: Props) {
  const mic = useRef<MicRef>(null)
  const show = useRef<Show>(null)
  const line = useRef<HTMLHeadingElement>(null)
  const [state, setState] = useState<ShowState>({ line: 0, status: 'ready', muted: false, silent: false })

  useEffect(() => {
    const running = createShow(lines, { speakers: findSpeakers(clips), onChange: setState, onLand: () => mic.current?.knock() })
    show.current = running
    setState(running.state())
    const hide = () => document.hidden && running.pause()
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      running.stop()
    }
  }, [lines, clips])

  const started = state.status !== 'ready'
  useEffect(() => {
    if (started) line.current?.focus()
  }, [started])

  const finished = state.status === 'done'
  useEffect(() => {
    if (finished) onDone()
  }, [finished, onDone])

  // Phones only allow speech that starts inside a tap, so both buttons start the show directly.
  function start(muted: boolean) {
    show.current?.setMuted(muted)
    show.current?.play()
  }

  if (state.status === 'ready') {
    return (
      <main className={styles.stage}>
        <div className={styles.beam} aria-hidden="true" />
        <div className={styles.words}>
          <h1 className={styles.ready} tabIndex={-1}>
            {isSample ? 'Here’s one we roasted earlier.' : 'The mic is hot.'}
          </h1>
          <p className={styles.aside}>
            {isSample
              ? 'A made-up resume and a real set. Five lines, read out loud.'
              : 'Five lines, read out loud. Then the fixes.'}
          </p>
        </div>
        <Mic className={styles.mic} ref={mic} />
        <div className={styles.controls}>
          <Button label="Start the show" variant="primary" size="lg" onClick={() => start(false)} />
          <Button label="Play it without sound" variant="secondary" size="lg" onClick={() => start(true)} />
        </div>
      </main>
    )
  }

  const playing = state.status === 'playing'
  return (
    <main className={styles.stage}>
      <div className={styles.beam} aria-hidden="true" />
      <div className={styles.words}>
        <h1 key={state.line} ref={line} className={styles.joke} tabIndex={-1} data-length={lines[state.line].length > 95 ? 'long' : 'short'}>
          {lines[state.line]}
        </h1>
        <ol className={styles.progress} aria-label={`Line ${state.line + 1} of ${lines.length}`}>
          {lines.map((_, i) => (
            <li key={i} data-state={i < state.line ? 'told' : i === state.line ? 'now' : 'next'} />
          ))}
        </ol>
      </div>
      <Mic className={styles.mic} ref={mic} />
      <div className={styles.controls}>
        <Button
          label={playing ? 'Pause' : 'Play'}
          variant="primary"
          size="lg"
          onClick={() => (playing ? show.current?.pause() : show.current?.play())}
        />
        {!state.silent && (
          <Button
            label={state.muted ? 'Sound on' : 'Sound off'}
            variant="secondary"
            size="lg"
            onClick={() => show.current?.setMuted(!state.muted)}
          />
        )}
        <Button label="Next line" variant="secondary" size="lg" onClick={() => show.current?.skip()} />
        <Button label="See fixes" variant="ghost" size="lg" onClick={onDone} />
      </div>
      {state.silent && <p className={styles.notice}>This browser has no voice, so you’re reading this one.</p>}
    </main>
  )
}
