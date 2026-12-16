/** Finds where a phrase sits on a resume, so it can be underlined. */

export interface TextItem {
  str: string
  /** Top-left corner and size, in page units. */
  x: number
  y: number
  width: number
  height: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Spot {
  page: number
  rects: Rect[]
}

interface PageText {
  items: TextItem[]
}

const LETTER = /[\p{L}\p{N}]/u
const squash = (text: string) => [...text.toLowerCase()].filter((c) => LETTER.test(c)).join('')
const MIN_LETTERS = 6

/** PDFs split text anywhere, so compare letters only and remember which piece each came from. */
function index(items: TextItem[]) {
  let letters = ''
  const origin: { item: number; at: number }[] = []
  items.forEach(({ str }, item) => {
    for (let at = 0; at < str.length; at++) {
      const letter = str[at].toLowerCase()
      if (letter.length === 1 && LETTER.test(letter)) {
        letters += letter
        origin.push({ item, at })
      }
    }
  })
  return { letters, origin }
}

function rectsBetween(items: TextItem[], origin: { item: number; at: number }[]): Rect[] {
  const rects: Rect[] = []
  for (const { item, at } of origin) {
    const { str, x, y, width, height } = items[item]
    const step = width / str.length
    const [left, right] = [x + at * step, x + (at + 1) * step]
    const last = rects.at(-1)
    if (last && Math.abs(last.y - y) < height / 2 && left >= last.x) last.width = right - last.x
    else rects.push({ x: left, y, width: right - left, height })
  }
  return rects
}

export function locate(pages: PageText[], phrase: string): Spot | null {
  const wanted = squash(phrase)
  if (wanted.length < MIN_LETTERS) return null
  for (const [page, { items }] of pages.entries()) {
    const { letters, origin } = index(items)
    const start = letters.indexOf(wanted)
    if (start >= 0) return { page, rects: rectsBetween(items, origin.slice(start, start + wanted.length)) }
  }
  return null
}

/** The words of the resume a joke is about: what it quotes, or else the longest run they share. */
export function phraseFor(pages: PageText[], joke: string): string | null {
  const quoted = [...joke.matchAll(/“([^”]+)”|"([^"]+)"|(?<!\p{L})[‘']([^‘]+?)[’'](?!\p{L})/gu)]
    .map((m) => m[1] ?? m[2] ?? m[3])
    .sort((a, b) => b.length - a.length)
  const direct = quoted.find((phrase) => locate(pages, phrase))
  if (direct) return direct

  const words = joke.split(/\s+/)
  for (let size = Math.min(8, words.length); size >= 2; size--)
    for (let start = 0; start + size <= words.length; start++) {
      const phrase = words.slice(start, start + size).join(' ')
      if (squash(phrase).length >= 10 && locate(pages, phrase)) return phrase
    }

  // One long word is enough: "your objective" is about the Objective.
  const longest = [...words].sort((a, b) => squash(b).length - squash(a).length)
  return longest.find((word) => squash(word).length >= 8 && locate(pages, word)) ?? null
}
