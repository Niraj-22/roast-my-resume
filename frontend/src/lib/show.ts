/**
 * Runs the roast one line at a time: spoken when it can be, on a reading timer when it can't.
 *
 * No voice is fully reliable. Clips run out, and browser speech may be missing, blocked, never start
 * or never say it finished. So the show has a list of speakers and moves down it when one fails,
 * "pause" means stop and later repeat the line, and a timer always stands behind the voice so the
 * show can't hang.
 */

import type { Speaker } from './speakers'

export interface ShowState {
  line: number
  status: 'ready' | 'playing' | 'paused' | 'done'
  muted: boolean
  /** Nothing here can speak, so the show is running on the timer. */
  silent: boolean
}

interface Options {
  /** Best first. */
  speakers?: Speaker[]
  onChange?: (state: ShowState) => void
  /** A line has just been delivered. */
  onLand?: (line: number) => void
}

const BEAT_MS = 900 // the pause for a laugh
const START_WITHIN_MS = 4000 // voices that load over the network are slow to begin
const MAX_FAILURES = 2 // in a row, before moving on to the next speaker
const readingTime = (line: string) => Math.max(2600, line.split(/\s+/).length * 360)

export function createShow(lines: string[], { speakers = [], onChange, onLand }: Options = {}) {
  const queue = [...speakers]
  let state: ShowState = { line: 0, status: 'ready', muted: false, silent: !queue.length }
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  function update(change: Partial<ShowState>) {
    state = { ...state, ...change }
    onChange?.(state)
  }

  function after(ms: number, then: () => void) {
    clearTimeout(timer)
    timer = setTimeout(then, ms)
  }

  function halt() {
    clearTimeout(timer)
    queue[0]?.cancel()
  }

  function land() {
    const { line } = state
    halt()
    onLand?.(line)
    after(BEAT_MS, () => {
      if (line + 1 >= lines.length) update({ status: 'done' })
      else deliver(line + 1)
    })
  }

  function deliver(line: number) {
    halt()
    update({ line, status: 'playing' })
    const text = lines[line]
    const speaker = queue[0]
    if (state.muted || !speaker) return after(readingTime(text), land)

    const fail = (final: boolean) => {
      halt()
      failures++
      if (final || failures >= MAX_FAILURES) {
        queue.shift()
        failures = 0
        if (queue.length) return deliver(line)
        update({ silent: true })
      }
      after(readingTime(text), land)
    }

    after(START_WITHIN_MS, () => fail(false))
    speaker.speak(line, text, {
      start: () => {
        failures = 0
        after(readingTime(text) * 2.5 + 3000, land)
      },
      end: land,
      fail,
    })
  }

  return {
    state: () => state,
    play() {
      if (state.status === 'playing') return
      deliver(state.status === 'done' ? 0 : state.line)
    },
    pause() {
      if (state.status !== 'playing') return
      halt()
      update({ status: 'paused' })
    },
    skip() {
      if (state.status === 'done') return
      const next = state.line + 1
      if (next >= lines.length) {
        halt()
        update({ status: 'done' })
      } else if (state.status === 'playing') deliver(next)
      else update({ line: next })
    },
    setMuted(value: boolean) {
      if (value === state.muted) return
      update({ muted: value })
      if (state.status === 'playing') deliver(state.line)
    },
    stop: halt,
  }
}

export type Show = ReturnType<typeof createShow>
