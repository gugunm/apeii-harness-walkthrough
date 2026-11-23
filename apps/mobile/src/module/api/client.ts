import { clearToken, readToken } from './session'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export function apiUrl(path: string): string {
  return `${API_URL}${path}`
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

let handleUnauthorized: (() => void) | null = null

/** Called when the API rejects the stored token (401): the app falls back to sign-in. */
export function setOnUnauthorized(handler: () => void): void {
  handleUnauthorized = handler
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = await readToken()
  const isForm = options.body instanceof FormData
  // A FormData body sets its own multipart content type (with the boundary).
  const headers: Record<string, string> = isForm ? {} : { 'content-type': 'application/json' }

  if (token) {
    headers.authorization = `Bearer ${token}`
  }

  let response: Response

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        isForm || options.body === undefined
          ? (options.body as FormData | undefined)
          : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, 'offline')
  }

  if (response.status === 401) {
    await clearToken()
    handleUnauthorized?.()
    throw new ApiError(401, 'unauthorized')
  }

  if (!response.ok) {
    let code = 'error'

    if (response.status !== 204) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null

      if (data && typeof data.error === 'string') {
        code = data.error
      }
    }

    throw new ApiError(response.status, code)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
