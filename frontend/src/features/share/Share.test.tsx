import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Share } from './Share'

const LINK = `${location.origin}/r/abc`
const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const open = () => render(<Share id="abc" total={39} headline="A joke." />)

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('nothing is public until the visitor confirms', async () => {
  respond(200, {})
  open()
  expect(screen.queryByText(LINK)).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
  await press('Make this card public')
  await waitFor(() => screen.getByText(LINK))
  expect(fetch).toHaveBeenCalledWith('/api/roast/abc/share', expect.objectContaining({ method: 'POST' }))
})

test('offers LinkedIn and WhatsApp with the right link', async () => {
  respond(200, {})
  open()
  await press('Make this card public')
  const linkedIn = await screen.findByRole('link', { name: /LinkedIn/ })
  expect(linkedIn.getAttribute('href')).toContain(encodeURIComponent(LINK))
  expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toContain(encodeURIComponent(LINK))
})

test('a failure says so and can be retried', async () => {
  respond(503, { error: { code: 'unavailable', message: 'Try again in a minute.' } })
  open()
  await press('Make this card public')
  await waitFor(() => screen.getByText('Try again in a minute.'))
  expect(screen.queryByText(LINK)).toBeNull()
  respond(200, {})
  await press('Make this card public')
  await waitFor(() => screen.getByText(LINK))
})

test('a shared card is still shown as shared after a refresh', async () => {
  respond(200, {})
  const first = open()
  await press('Make this card public')
  await waitFor(() => screen.getByText(LINK))
  first.unmount()
  open()
  expect(screen.getByText(LINK)).toBeTruthy()
})
