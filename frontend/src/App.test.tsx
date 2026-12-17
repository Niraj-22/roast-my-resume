import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import demo from './demo.json'

vi.mock('./figures/Mic', () => ({ Mic: () => null }))
vi.mock('./lib/resume', () => ({ drawResume: vi.fn(async () => Promise.reject(new Error('no PDF engine here'))) }))

const REPORT = { ...demo, id: 'abc', total: 71, headline: 'My own headline.', truncated: true }
const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
// Screens load on demand, so a button may take a moment to exist.
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))

async function submit(container: HTMLElement) {
  const file = new File(['%PDF-'], 'me.pdf', { type: 'application/pdf' })
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, file)
  await press('Roast my resume')
}

beforeEach(() => {
  sessionStorage.clear()
  history.replaceState(null, '')
  window.scrollTo = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('upload, show, report', async () => {
  respond(200, REPORT)
  const { container } = render(<App />)
  await submit(container)

  await waitFor(() => screen.getByRole('button', { name: 'Start the show' }))
  await press('Play it without sound')
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(demo.roast[0])
  await press('Next line')
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(demo.roast[1]))
  await press('See fixes')

  expect(await screen.findByText('71')).toBeTruthy()
  expect(screen.getByText('My own headline.')).toBeTruthy()
  expect(screen.getByText(/only read the first 7,000/)).toBeTruthy()
  expect(document.activeElement?.tagName).toBe('H1')
})

test('the sample works with the server down', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('down'))))
  render(<App />)
  await press('Watch a sample roast')
  await press('Play it without sound')
  await press('See fixes')
  expect(await screen.findByText(/This is a sample/)).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

test('a scanned PDF explains itself on the file field', async () => {
  respond(422, { error: { code: 'no_text', message: 'It is probably a scan.' } })
  const { container } = render(<App />)
  await submit(container)
  await waitFor(() => expect(screen.getAllByText('It is probably a scan.').length).toBeGreaterThan(0))
  expect(screen.queryByRole('alert')?.textContent ?? '').not.toContain('sample roast')
})

test('a busy server keeps the file, so trying again is one click', async () => {
  respond(503, { error: { code: 'busy', message: 'Fully booked.' } })
  const { container } = render(<App />)
  await submit(container)
  await waitFor(() => screen.getByText(/Fully booked.*sample roast/))

  respond(200, REPORT)
  await press('Roast my resume')
  await waitFor(() => screen.getByRole('button', { name: 'Start the show' }))
})

test('cancelling returns to the start without an error', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((_: string, init: RequestInit) => {
      return new Promise((_, reject) =>
        init.signal!.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))),
      )
    }),
  )
  const { container } = render(<App />)
  await submit(container)
  await press('Cancel')
  expect(screen.getByRole('button', { name: 'Roast my resume' })).toBeTruthy()
  expect(screen.queryByText(/Something went wrong/)).toBeNull()
})

test('a refresh keeps the report, a new roast clears it', async () => {
  respond(200, REPORT)
  const first = render(<App />)
  await submit(first.container)
  await waitFor(() => screen.getByRole('button', { name: 'Start the show' }))
  first.unmount()

  render(<App />)
  expect(screen.getByText('My own headline.')).toBeTruthy()
  await press('New roast')
  expect(sessionStorage.getItem('roast')).toBeNull()
})

test('the Back button returns to the start', async () => {
  render(<App />)
  await press('Watch a sample roast')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await waitFor(() => screen.getByRole('button', { name: 'Roast my resume' }))
})

test('a file that cannot be pictured still gets its roast and fixes', async () => {
  respond(200, REPORT)
  const { container } = render(<App />)
  await submit(container)
  await waitFor(() => screen.getByRole('button', { name: 'Start the show' }))
  expect(screen.queryByRole('img', { name: /resume/i })).toBeNull()
  await press('Play it without sound')
  await press('See fixes')
  expect(screen.getByText(demo.fixes[0].before)).toBeTruthy()
})

test('the report tabs switch between fixes, jokes and sharing', async () => {
  respond(200, REPORT)
  const { container } = render(<App />)
  await submit(container)
  await waitFor(() => screen.getByRole('button', { name: 'Start the show' }))
  await press('Play it without sound')
  await press('See fixes')
  await userEvent.click(screen.getByRole('tab', { name: 'The jokes' }))
  expect(screen.getByText(demo.roast[4])).toBeTruthy()
  await userEvent.click(screen.getByRole('tab', { name: 'Share' }))
  expect(screen.getByRole('button', { name: 'Make this card public' })).toBeTruthy()
})
