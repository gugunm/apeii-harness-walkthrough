import { apiFetch, apiUrl } from '../api/client'
import { clearToken, saveToken } from '../api/session'
import { unregisterPush } from '../push/push'

async function post(path: string, body: unknown): Promise<Response> {
  try {
    return await fetch(apiUrl(path), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the server. Check your connection.')
  }
}

async function exchangeSession(response: Response): Promise<void> {
  const token = response.headers.get('set-auth-token')

  if (!response.ok || !token) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null

    throw new Error(data?.message ?? 'Something went wrong. Try again.')
  }

  await saveToken(token)
}

export async function signIn(email: string, password: string): Promise<void> {
  const response = await post('/api/auth/sign-in/email', { email, password })

  await exchangeSession(response)
}

export async function signUp(input: {
  name: string
  email: string
  password: string
}): Promise<void> {
  const response = await post('/api/auth/sign-up/email', input)

  await exchangeSession(response)
}

export async function signOut(): Promise<void> {
  await unregisterPush()

  try {
    await apiFetch('/api/auth/sign-out', { method: 'POST' })
  } catch {
    // offline or already signed out: the local token is removed either way
  }

  await clearToken()
}
