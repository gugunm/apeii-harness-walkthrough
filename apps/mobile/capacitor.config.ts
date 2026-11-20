import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'dev.rukun.app',
  appName: 'Kinora',
  webDir: 'dist',
  // http scheme so the app can call self-hosted http APIs without mixed-content blocks.
  // Bearer-token auth (decision 0004) does not need a secure origin.
  server: { androidScheme: 'http' },
}

export default config
