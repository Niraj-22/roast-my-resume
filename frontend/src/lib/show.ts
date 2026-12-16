/**
 * Runs the roast: one line at a time, spoken when the browser can, on a reading timer when it can't.
 *
 * Browser speech is unreliable. It may be missing, blocked, never start, or never say it finished,
 * and pausing it loses the line on Android. So each line is its own utterance, "pause" means stop
 * and later repeat the line, and a timer always stands behind the voice so the show can't hang.
 */

export type Synth = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>

export interface ShowState {
  line: number
  status: 'ready' | 'playing' | 'paused' | 'done'
  muted: boolean
  /** The browser couldn't speak, so the show is running on the timer. */
  silent: boolean
}

interface Options {
  synth?: Synth
  muted?: boolean
  onChange?: (state: ShowState) => void
  /** A line has just been delivered. */
  onLand?: (line: number) => void
}

const BEAT_MS = 900 // the pause for a laugh
const START_WITHIN_MS = 4000 // voices that load over the network are slow to begin
const AFTER_CANCEL_MS = 120 // Chrome can drop a line spoken right after cancel()
const MAX_FAILURES = 2
const readingTime = (line: string) => Math.max(2600, line.split(/\s+/).length * 360)

export function createShow(lines: string[], { synth, muted = false, onChange, onLand }: Options = {}) {
  let state: ShowState = { line: 0, status: 'ready', muted, silent: !synth }
  let timer: ReturnType<typeof setTimeout> | undefined
  let turn = 0 // events from an earlier turn are stale and ignored
  let failures = 0 // in a row
  let justCancelled = false
  // Chrome drops an utterance's events if nothing else refers to it.
  let utterance: SpeechSynthesisUtterance | undefined

  function update(change: Partial<ShowState>) {
    state = { ...state, ...change }
    onChange?.(state)
  }

  function halt() {
    turn++
    clearTimeout(timer)
    if (utterance) {
      synth?.cancel()
      justCancelled = true
    }
    utterance = undefined
  }

  function after(ms: number, then: () => void) {
    const mine = turn
    clearTimeout(timer)
    timer = setTimeout(() => mine === turn && then(), ms)
  }

  function land() {
    const { line } = state
    halt()
    onLand?.(line)
    after(BEAT_MS, () => {
      if (line + 1 >= lines.length) return update({ status: 'done' })
      deliver(line + 1)
    })
  }

  function deliver(line: number) {
    halt()
    update({ line, status: 'playing' })
    const text = lines[line]
    if (state.muted || state.silent || !synth) return after(readingTime(text), land)

    const mine = turn
    const current = (action: () => void) => () => void (mine === turn && action())
    const giveUp = (blocked = false) => {
      halt()
      failures++
      if (blocked || failures >= MAX_FAILURES) update({ silent: true })
      after(readingTime(text), land)
    }

    const speech = new SpeechSynthesisUtterance(text)
    speech.lang = 'en-US'
    const voices = synth.getVoices().filter((voice) => voice.lang.startsWith('en'))
    const voice = voices.find((v) => v.default) ?? voices[0]
    if (voice) {
      speech.voice = voice
      speech.lang = voice.lang
    }
    speech.onstart = current(() => {
      failures = 0
      after(readingTime(text) * 2.5 + 3000, land)
    })
    speech.onend = current(() => {
      utterance = undefined // it finished by itself, so there is nothing to cancel
      land()
    })
    speech.onerror = (event) => current(() => giveUp(event.error === 'not-allowed'))()

    const begin = () => {
      utterance = speech
      after(START_WITHIN_MS, () => giveUp())
      synth.speak(speech)
    }
    // The first line must be spoken inside the tap that started the show, so it never waits.
    if (justCancelled) after(AFTER_CANCEL_MS, begin)
    else begin()
    justCancelled = false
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
