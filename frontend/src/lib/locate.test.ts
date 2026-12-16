import { expect, test } from 'vitest'
import { locate, phraseFor, type TextItem } from './locate'

/** Ten units per character, so positions are easy to read. */
const item = (str: string, x: number, y: number): TextItem => ({ str, x, y, width: str.length * 10, height: 12 })
const page = (...items: TextItem[]) => ({ items })

const RESUME = [
  page(
    item('Dana Whitfield', 50, 40),
    item('', 50, 100),
    item('Responsible for various office tasks', 70, 100),
    item('Cut checkout latency by moving the slow', 70, 120),
    item('fraud checks into Kafka', 70, 134),
  ),
  page(item('Worked on the team’s spreadsheets', 70, 60)),
]

test('finds a whole line', () => {
  expect(locate(RESUME, 'Responsible for various office tasks')).toEqual({
    page: 0,
    rects: [{ x: 70, y: 100, width: 360, height: 12 }],
  })
})

test('finds part of a line', () => {
  expect(locate(RESUME, 'various office')?.rects).toEqual([{ x: 70 + 160, y: 100, width: 140, height: 12 }])
})

test('follows a phrase onto the next line', () => {
  const found = locate(RESUME, 'the slow fraud checks')!
  expect(found.rects.map((r) => r.y)).toEqual([120, 134])
})

test('joins pieces that sit on one line', () => {
  const split = [page(item('Built ', 0, 10), item('REST APIs', 60, 10), item(' in Go', 150, 10))]
  expect(locate(split, 'Built REST APIs in Go')?.rects).toEqual([{ x: 0, y: 10, width: 210, height: 12 }])
})

test('ignores case, quotes and spacing, and looks on every page', () => {
  expect(locate(RESUME, "worked on the  team's Spreadsheets")?.page).toBe(1)
})

test('gives nothing for text that is not there, or too short to be sure', () => {
  expect(locate(RESUME, 'Ran a lemonade stand')).toBeNull()
  expect(locate(RESUME, 'for')).toBeNull()
})

test('a joke points at the words it quotes', () => {
  expect(phraseFor(RESUME, '“Responsible for various office tasks” is as vague as fog.')).toBe(
    'Responsible for various office tasks',
  )
  expect(phraseFor(RESUME, "You ‘worked on’ it, and the 'team’s spreadsheets' wept.")).toBe('team’s spreadsheets')
})

test('without quotes, the longest shared run of words is used', () => {
  expect(phraseFor(RESUME, 'So you moved the slow fraud checks and then had lunch')).toBe('the slow fraud checks')
})

test('one distinctive word is enough', () => {
  expect(phraseFor(RESUME, 'Those spreadsheets deserve a medal')).toBe('spreadsheets')
})

test('a joke with nothing in common points nowhere', () => {
  expect(phraseFor(RESUME, 'Even a toaster has more ambition')).toBeNull()
})
