import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import demo from '../demo.json'
import { roastClips } from './clips'

const report = (id: string) => ({ ...demo, voice: demo.roast.map((_, i) => `${id}-${i}`) })
const asked = () => vi.mocked(fetch).mock.calls.map(([, init]) => JSON.parse(init!.body as string).token)

beforeEach(() => {
  let n = 0
  URL.createObjectURL = vi.fn(() => `blob:${n++}`)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('mp3')))
})
afterEach(() => vi.unstubAllGlobals())

test('no clips when the AI voice has run out', () => {
  expect(roastClips({ ...demo, voice: null }, 'mild')).toBeUndefined()
})

test('loads the next line early, and each line only once', async () => {
  const load = roastClips(report('a'), 'mild')!
  await load(0)
  await vi.waitFor(() => expect(asked()).toEqual(['a-0', 'a-1']))
  await load(1)
  await load(0)
  await vi.waitFor(() => expect(asked()).toEqual(['a-0', 'a-1', 'a-2']))
})

test('a refused clip rejects, so the browser voice can take over', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })))
  await expect(roastClips(report('b'), 'mild')!(0)).rejects.toThrow()
})
