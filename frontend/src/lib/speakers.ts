import { bestVoice } from './voice'

export interface SpeakerEvents {
  start: () => void
  end: () => void
  /** This line couldn't be spoken. `final` means the speaker won't recover. */
  fail: (final: boolean) => void
}

/** Something that can say a line. The show tries its speakers in order. */
export interface Speaker {
  speak: (line: number, text: string, on: SpeakerEvents) => void
  /** Stop now. No event may fire for the stopped line afterwards. */
  cancel: () => void
}

export type Synth = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>

const AFTER_CANCEL_MS = 120 // Chrome can drop a line spoken right after cancel()

export function browserSpeaker(synth: Synth): Speaker {
  // Chrome loses an utterance's events if nothing else refers to it.
  let current: SpeechSynthesisUtterance | undefined
  let justCancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined

  return {
    speak(_, text, on) {
      const speech = new SpeechSynthesisUtterance(text)
      const voice = bestVoice(synth.getVoices())
      if (voice) speech.voice = voice
      speech.lang = voice?.lang ?? 'en-US'
      const mine = (action: () => void) => () => void (current === speech && action())
      speech.onstart = mine(on.start)
      speech.onend = mine(() => {
        current = undefined // it finished by itself, so there is nothing to cancel
        on.end()
      })
      speech.onerror = (event) => mine(() => on.fail(event.error === 'not-allowed'))()
      current = speech
      // The first line must be spoken inside the tap that started the show, so it never waits.
      if (justCancelled) timer = setTimeout(mine(() => synth.speak(speech)), AFTER_CANCEL_MS)
      else synth.speak(speech)
      justCancelled = false
    },
    cancel() {
      clearTimeout(timer)
      if (!current) return
      current = undefined
      justCancelled = true
      synth.cancel()
    },
  }
}

const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='

/** Plays clips. One audio element is reused, because phones only trust the one a tap has started. */
export function clipSpeaker(load: (line: number) => Promise<string>, audio: HTMLAudioElement): Speaker {
  let turn = 0
  let unlocked = false

  return {
    speak(line, _, on) {
      const mine = ++turn
      const current = (action: () => void) => () => void (mine === turn && action())
      audio.onplaying = audio.onended = audio.onerror = null
      if (!unlocked) {
        audio.src = SILENCE
        audio.play().catch(() => {})
        unlocked = true
      }
      const failed = current(() => on.fail(true))
      load(line)
        .then((url) => {
          if (mine !== turn) return
          audio.onplaying = current(on.start)
          audio.onended = current(on.end)
          audio.onerror = failed
          audio.src = url
          return audio.play()
        })
        .catch(failed)
    },
    cancel() {
      turn++
      audio.pause()
    },
  }
}
