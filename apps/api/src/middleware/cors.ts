import { cors } from 'hono/cors'

export const allowedOrigins = [
  process.env.PLATFORM_URL ?? 'http://localhost:5173',
  process.env.MOBILE_URL ?? 'http://localhost:5174',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
]

export const corsMiddleware = cors({
  origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['set-auth-token'],
  credentials: true,
})
