import { expect, test } from 'vitest'
import { bestVoice } from './voice'

const voice = (name: string, lang = 'en-US', isDefault = false) =>
  ({ name, lang, default: isDefault, localService: true, voiceURI: name }) as SpeechSynthesisVoice

const DAVID = voice('Microsoft David - English (United States)', 'en-US', true)

test('Edge: a natural voice beats the robotic default', () => {
  const natural = voice('Microsoft Andrew Online (Natural) - English (United States)')
  expect(bestVoice([DAVID, natural])).toBe(natural)
})

test('Chrome: a Google voice beats the robotic default', () => {
  const google = voice('Google UK English Male', 'en-GB')
  expect(bestVoice([DAVID, voice('Google Deutsch', 'de-DE'), google])).toBe(google)
})

test('Apple: an enhanced voice beats a plain one, and novelty voices lose', () => {
  const enhanced = voice('Daniel (Enhanced)', 'en-GB')
  expect(bestVoice([voice('Bad News'), voice('Samantha'), enhanced])).toBe(enhanced)
  expect(bestVoice([voice('Zarvox'), voice('Samantha')])?.name).toBe('Samantha')
})

test('never picks a voice for another language', () => {
  expect(bestVoice([voice('Microsoft Katja Online (Natural)', 'de-DE')])).toBeUndefined()
})

test('a robotic voice is still better than silence', () => {
  expect(bestVoice([DAVID])).toBe(DAVID)
})
