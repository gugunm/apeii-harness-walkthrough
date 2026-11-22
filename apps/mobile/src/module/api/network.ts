import { useEffect, useState } from 'react'

/**
 * Connectivity for the "No connection" banner and disabled API actions (screens.md, Offline).
 * `navigator.onLine` plus the online/offline events needs no plugin and works in the browser
 * and the Capacitor WebView. It reports the device network, not whether the API answered; a
 * request that fails anyway still shows the screen's own error state.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)

    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)

    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return online
}
