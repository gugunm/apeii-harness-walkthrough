import { account, db, session, user, verification } from '@apeii/db'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { bearer } from 'better-auth/plugins'

const platformOrigin = process.env.PLATFORM_URL || 'http://localhost:5173'
const mobileOrigin = process.env.MOBILE_URL || 'http://localhost:5174'
const secret = process.env.BETTER_AUTH_SECRET

// The dev fallback is public, so anyone could forge sessions with it. The image sets production.
if (!secret && process.env.NODE_ENV === 'production') {
  throw new Error('Set BETTER_AUTH_SECRET (for example: openssl rand -hex 32)')
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  secret: secret || 'dev-secret-change-me-dev-secret-change-me',
  trustedOrigins: [
    platformOrigin,
    mobileOrigin,
    'capacitor://localhost',
    'https://localhost',
    'http://localhost',
  ],
  plugins: [bearer()],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification },
  }),
  emailAndPassword: { enabled: true },
})
