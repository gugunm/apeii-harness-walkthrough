import { Preferences } from '@capacitor/preferences'

const TOKEN_KEY = 'kinora_session_token'

/** Bearer token storage. Preferences works on iOS, Android and falls back to localStorage on the web. */
export async function readToken(): Promise<string | null> {
  try {
    const { value } = await Preferences.get({ key: TOKEN_KEY })

    return value ?? null
  } catch {
    return localStorage.getItem(TOKEN_KEY)
  }
}

export async function saveToken(token: string): Promise<void> {
  try {
    await Preferences.set({ key: TOKEN_KEY, value: token })
  } catch {
    localStorage.setItem(TOKEN_KEY, token)
  }
}

export async function clearToken(): Promise<void> {
  try {
    await Preferences.remove({ key: TOKEN_KEY })
  } catch {
    // Preferences unavailable: the localStorage copy is removed below anyway
  }

  localStorage.removeItem(TOKEN_KEY)
}
