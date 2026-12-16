import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createShow, type ShowState } from './show'
import { browserSpeaker, clipSpeaker, type Synth } from './speakers'

const LINES = ['First joke here.', 'Second joke here.', 'Last joke here.']

/** A voice we control: tests decide when a line starts, ends or fails. */
function fakeSynth() {
  const spoken: SpeechSynthesisUtterance[] = []
  const synth: Synth = {
    speak: vi.fn((u) => void spoken.push(u)),
    cancel: vi.fn(() => {
      // Real browsers fire the old line's error after cancel. It must be ignored.
      const last = spoken.at(-1)
      queueMicrotask(() => last?.onerror?.({ error: 'canceled' } as SpeechSynthesisErrorEvent))
    }),
    getVoices: () => [],
  }
  const last = () => spoken.at(-1)!
  return {
    synth,
    spoken,
    start: () => last().onstart?.({} as SpeechSynthesisEvent),
    end: () => last().onend?.({} as SpeechSynthesisEvent),
    fail: (error: string) => last().onerror?.({ error } as SpeechSynthesisErrorEvent),
  }
}

function setup(synth?: Synth) {
  const states: ShowState[] = []
  const onLand = vi.fn()
  const speakers = synth ? [browserSpeaker(synth)] : []
  const show = createShow(LINES, { speakers, onChange: (s) => states.push(s), onLand })
  return { show, onLand, now: () => show.state() }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('speaks line by line and finishes', () => {
  const voice = fakeSynth()
  const { show, now, onLand } = setup(voice.synth)
  show.play()
  expect(voice.spoken[0].text).toBe(LINES[0])
  expect(now()).toMatchObject({ line: 0, status: 'playing' })

  for (let i = 0; i < 3; i++) {
    expect(now().line).toBe(i)
    voice.start()
    voice.end()
    expect(onLand).toHaveBeenCalledTimes(i + 1)
    vi.advanceTimersByTime(1500)
  }
  expect(now().status).toBe('done')
})

test('pause stops the voice, play repeats the same line from its start', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  voice.start()
  show.pause()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(now()).toMatchObject({ line: 0, status: 'paused' })

  show.play()
  await vi.advanceTimersByTimeAsync(200)
  expect(voice.spoken.map((u) => u.text)).toEqual([LINES[0], LINES[0]])
})

test('skip moves on, and the cut-off line cannot advance the show again', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  voice.start()
  show.skip()
  await vi.advanceTimersByTimeAsync(0)
  expect(now().line).toBe(1)
  show.skip()
  show.skip()
  expect(now().status).toBe('done')
})

test('skip while paused shows the next line but stays paused', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  show.pause()
  show.skip()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(now()).toMatchObject({ line: 1, status: 'paused' })
})

test('with no voice available, lines advance on a reading timer', () => {
  const { show, now } = setup(undefined)
  show.play()
  expect(now().line).toBe(0)
  vi.advanceTimersByTime(60_000)
  expect(now().status).toBe('done')
})

test('a voice that never starts falls back to the timer', () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  vi.advanceTimersByTime(60_000)
  expect(now()).toMatchObject({ status: 'done', silent: true })
})

test('a line that ends by itself is not cancelled, which can jam real browsers', () => {
  const voice = fakeSynth()
  const { show } = setup(voice.synth)
  show.play()
  voice.start()
  voice.end()
  vi.advanceTimersByTime(1500)
  expect(voice.synth.cancel).not.toHaveBeenCalled()
  expect(voice.spoken).toHaveLength(2)
})

test('one slow line does not silence the rest of the show', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  while (now().line === 0) await vi.advanceTimersByTimeAsync(500) // never started
  await vi.advanceTimersByTimeAsync(200)
  expect(voice.spoken).toHaveLength(2)
  voice.start()
  expect(now().silent).toBe(false)
})

test('a voice that starts but never ends does not hang the show', () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  voice.start()
  vi.advanceTimersByTime(30_000)
  expect(now().line).toBeGreaterThan(0)
})

test('a blocked voice falls back to the timer', () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  voice.fail('not-allowed')
  expect(now()).toMatchObject({ line: 0, silent: true, status: 'playing' })
  vi.advanceTimersByTime(60_000)
  expect(now().status).toBe('done')
})

test('muting mid-line keeps the show moving without the voice', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  voice.start()
  show.setMuted(true)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(now()).toMatchObject({ status: 'done', muted: true })
  expect(voice.spoken).toHaveLength(1)
})

test('stop silences everything for good', async () => {
  const voice = fakeSynth()
  const { show, now } = setup(voice.synth)
  show.play()
  show.stop()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(voice.synth.cancel).toHaveBeenCalled()
  expect(now().line).toBe(0)
})

test('can be replayed after it finishes', () => {
  const { show, now } = setup(undefined)
  show.play()
  vi.advanceTimersByTime(60_000)
  show.play()
  expect(now()).toMatchObject({ line: 0, status: 'playing' })
})

/** An audio element we control. */
function fakeAudio() {
  const audio = { src: '', onplaying: null, onended: null, onerror: null, pause: vi.fn() } as unknown as HTMLAudioElement
  const played: string[] = []
  audio.play = vi.fn(async () => void played.push(audio.src))
  return { audio, played }
}

test('plays recorded clips when there are some, not the browser voice', async () => {
  const voice = fakeSynth()
  const { audio, played } = fakeAudio()
  const clips = clipSpeaker(async (line) => `clip-${line}`, audio)
  const show = createShow(LINES, { speakers: [clips, browserSpeaker(voice.synth)] })
  show.play()
  await vi.advanceTimersByTimeAsync(0)
  expect(played.at(-1)).toBe('clip-0')
  audio.onplaying?.({} as Event)
  audio.onended?.({} as Event)
  await vi.advanceTimersByTimeAsync(1500)
  expect(played.at(-1)).toBe('clip-1')
  expect(voice.spoken).toHaveLength(0)
})

test('unlocks audio inside the tap, before the clip has arrived', () => {
  const { audio } = fakeAudio()
  const show = createShow(LINES, { speakers: [clipSpeaker(() => new Promise(() => {}), audio)] })
  show.play()
  expect(audio.play).toHaveBeenCalledTimes(1)
})

test('if a clip fails, the browser voice takes over for the rest of the show', async () => {
  const voice = fakeSynth()
  const { audio } = fakeAudio()
  const load = vi.fn(async () => Promise.reject(new Error('429')))
  const show = createShow(LINES, { speakers: [clipSpeaker(load, audio), browserSpeaker(voice.synth)] })
  show.play()
  await vi.advanceTimersByTimeAsync(200)
  expect(voice.spoken.map((u) => u.text)).toEqual([LINES[0]])
  voice.start()
  voice.end()
  await vi.advanceTimersByTimeAsync(1500)
  expect(voice.spoken).toHaveLength(2)
  expect(load).toHaveBeenCalledTimes(1)
})

test('a clip that arrives after pausing stays quiet', async () => {
  const { audio, played } = fakeAudio()
  let arrive: (url: string) => void = () => {}
  const show = createShow(LINES, { speakers: [clipSpeaker(() => new Promise((r) => (arrive = r)), audio)] })
  show.play()
  show.pause()
  arrive('late-clip')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(played).not.toContain('late-clip')
  expect(show.state()).toMatchObject({ line: 0, status: 'paused' })
})
