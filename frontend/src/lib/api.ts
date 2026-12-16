import type { Level, Report } from './types'

export class ApiError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('offline', 'We can’t reach the club. Check your connection and try again.')
  }
  const body = await response.json().catch(() => null)
  if (response.ok && body) return body as T
  throw new ApiError(
    body?.error?.code ?? 'unavailable',
    body?.error?.message ?? 'Something broke on our side. Try again in a minute.',
  )
}

export function roastResume(file: File, level: Level, signal?: AbortSignal): Promise<Report> {
  const body = new FormData()
  body.set('file', file)
  body.set('level', level)
  return call('/api/roast', { method: 'POST', body, signal })
}

/** Makes the roast's card public. There is no undo: previews are copied by other sites. */
export function shareRoast(id: string): Promise<unknown> {
  return call(`/api/roast/${id}/share`, { method: 'POST' })
}
