import { ApiError } from './api'
import type { Level, Report } from './types'

/** Gives the address of a line's recording. Rejects when there isn't one. */
export type ClipLoader = (line: number) => Promise<string>

/** The sample was recorded once, with backend/record_sample.py. */
export const sampleClips: ClipLoader = async (line) => `/sample/${line + 1}.mp3`

// The server plays each line twice at most, so clips are kept for "Watch it again".
const kept = new Map<string, Promise<string>>()

async function fetchClip(text: string, level: Level, token: string): Promise<string> {
  const response = await fetch('/api/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, level, token }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new ApiError('voice_unavailable', 'No recording for this line.')
  return URL.createObjectURL(await response.blob())
}

/** Recordings for a real roast, or undefined when today's AI voice has run out. */
export function roastClips({ roast, voice }: Report, level: Level): ClipLoader | undefined {
  if (!voice) return undefined
  const get = (line: number) => {
    const token = voice[line]
    let clip = kept.get(token)
    if (!clip) {
      clip = fetchClip(roast[line], level, token)
      kept.set(token, clip)
      clip.catch(() => kept.delete(token))
    }
    return clip
  }
  return (line) => {
    const clip = get(line)
    // Fetch the next joke while this one plays, so there's no gap between them.
    if (line + 1 < roast.length) clip.then(() => get(line + 1)).catch(() => {})
    return clip
  }
}
