import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { PushNotifications } from '@capacitor/push-notifications'
import { apiFetch } from '../api/client'

const TOKEN_KEY = 'kinora_push_token'
let listening = false

async function saveToken(token: string): Promise<void> {
  await apiFetch('/api/push-tokens', {
    method: 'PUT',
    body: { token, platform: Capacitor.getPlatform() },
  })
  await Preferences.set({ key: TOKEN_KEY, value: token })
}

/** Asks for notification permission and registers this device. False when it is not allowed. */
export async function registerPush(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false

  let permission = await PushNotifications.checkPermissions()

  if (permission.receive.startsWith('prompt')) {
    permission = await PushNotifications.requestPermissions()
  }

  if (permission.receive !== 'granted') return false

  if (!listening) {
    listening = true
    await PushNotifications.addListener('registration', ({ value }) => {
      saveToken(value).catch(() => undefined)
    })
    await PushNotifications.addListener('registrationError', (error) => {
      console.warn('push registration failed', error)
    })
  }

  await PushNotifications.register()

  return true
}

/** Calls back with the data of a notification the user tapped. Returns a function that stops listening. */
export async function onPushTap(handler: (data: Record<string, string>) => void) {
  if (!Capacitor.isNativePlatform()) return () => undefined

  const listener = await PushNotifications.addListener(
    'pushNotificationActionPerformed',
    (event) => {
      handler(event.notification.data ?? {})
    },
  )

  return () => {
    void listener.remove()
  }
}

/** Removes this device's token from the server; call before the session token is cleared. */
export async function unregisterPush(): Promise<void> {
  const { value } = await Preferences.get({ key: TOKEN_KEY })

  if (!value) return

  try {
    await apiFetch('/api/push-tokens', { method: 'DELETE', body: { token: value } })
  } catch {
    // offline: the row stays until this device registers for another member or FCM drops it
  }

  await Preferences.remove({ key: TOKEN_KEY })
}
