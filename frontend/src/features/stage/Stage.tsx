import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Desk } from '../../components/Desk'
import { ResumeSheet, type Mark } from '../../components/ResumeSheet'
import type { MicRef } from '../../figures/Mic'
import type { ClipLoader } from '../../lib/clips'
import { phraseFor } from '../../lib/locate'
import type { ResumePage } from '../../lib/resume'
import { createShow, type Show, type ShowState } from '../../lib/show'
import { browserSpeaker, clipSpeaker, type Speaker } from '../../lib/speakers'
import styles from './stage.module.css'

interface Props {
  lines: string[]
  /** Recordings of the lines, if there are any. */
  clips?: ClipLoader
  /** The resume itself, when this browser still has it. */
  pages: ResumePage[] | null
  isSample: boolean
  onDone: () => void
  onHome: () => void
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

export function Stage({ lines, clips, pages, isSample, onDone, onHome }: Props) {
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

  // Each joke underlines the words it is about, as it is told.
  const phrases = useMemo(() => lines.map((joke) => pages && phraseFor(pages, joke)), [lines, pages])
  const marks = useMemo(() => {
    if (!started) return []
    const told = new Map<string, Mark>()
    phrases.slice(0, state.line + 1).forEach((phrase, i) => {
      if (phrase) told.set(phrase, { phrase, isActive: i === state.line })
    })
    return [...told.values()]
  }, [phrases, started, state.line])

  const sheet = pages && <ResumeSheet pages={pages} marks={marks} label={isSample ? 'The sample resume' : 'Your resume'} />

  if (!started) {
    return (
      <Desk
        onHome={onHome}
        sheet={sheet}
        mic={mic}
        bar={
          <>
            <Button label="Start the show" variant="primary" size="lg" onClick={() => start(false)} />
            <Button label="Play it without sound" variant="ghost" size="lg" onClick={() => start(true)} />
          </>
        }
      >
        <h1 className={styles.ready} tabIndex={-1}>
          {isSample ? 'Here’s one we marked earlier.' : 'It’s marked. Ready?'}
        </h1>
        <p className={styles.aside}>
          {isSample
            ? 'A made-up resume and a real set. Five jokes, read out loud.'
            : 'Five jokes, read out loud. Then the fixes.'}
        </p>
      </Desk>
    )
  }

  const playing = state.status === 'playing'
  return (
    <Desk
      onHome={onHome}
      sheet={sheet}
      mic={mic}
      bar={
        <>
          <div className={styles.controls}>
            <Button
              label={playing ? 'Pause' : 'Play'}
              variant="primary"
              size="lg"
              onClick={() => (playing ? show.current?.pause() : show.current?.play())}
            />
            <Button label="Next line" variant="secondary" size="lg" onClick={() => show.current?.skip()} />
            {!state.silent && (
              <Button
                label={state.muted ? 'Sound on' : 'Sound off'}
                variant="ghost"
                size="lg"
                onClick={() => show.current?.setMuted(!state.muted)}
              />
            )}
            <Button label="See fixes" variant="ghost" size="lg" onClick={onDone} />
          </div>
          <ol className={styles.progress} aria-label={`Line ${state.line + 1} of ${lines.length}`}>
            {lines.map((_, i) => (
              <li key={i} data-state={i < state.line ? 'told' : i === state.line ? 'now' : 'next'} />
            ))}
          </ol>
          {state.silent && <p className={styles.notice}>No voice available, so you’re reading this one.</p>}
        </>
      }
    >
      {state.line > 0 && <p className={styles.told}>{lines[state.line - 1]}</p>}
      <h1 key={state.line} ref={line} className={styles.joke} tabIndex={-1}>
        {lines[state.line]}
      </h1>
    </Desk>
  )
}
