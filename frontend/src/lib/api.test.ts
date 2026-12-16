import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, roastResume } from './api'

const file = new File(['%PDF-'], 'me.pdf')
const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })))

afterEach(() => vi.unstubAllGlobals())

test('sends the file and level, returns the report', async () => {
  respond(200, { id: '1', total: 55 })
  expect(await roastResume(file, 'brutal')).toMatchObject({ total: 55 })
  const [url, init] = vi.mocked(fetch).mock.calls[0]
  expect(url).toBe('/api/roast')
  expect((init!.body as FormData).get('level')).toBe('brutal')
})

test('passes on the server message and code', async () => {
  respond(422, { error: { code: 'no_text', message: 'It is a scan.' } })
  await expect(roastResume(file, 'mild')).rejects.toMatchObject({ code: 'no_text', message: 'It is a scan.' })
})

test('a crash page instead of JSON still gives a readable message', async () => {
  respond(500, '<html>Server Error</html>')
  const error = await roastResume(file, 'mild').catch((e) => e)
  expect(error).toBeInstanceOf(ApiError)
  expect(error.message).not.toMatch(/JSON|html/i)
})

test('being offline gives a readable message', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
  await expect(roastResume(file, 'mild')).rejects.toMatchObject({ code: 'offline' })
})

test('cancelling is not reported as an error', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new DOMException('stop', 'AbortError'))))
  await expect(roastResume(file, 'mild')).rejects.toMatchObject({ name: 'AbortError' })
})
