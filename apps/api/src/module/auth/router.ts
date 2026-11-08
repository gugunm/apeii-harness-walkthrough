import { Hono } from 'hono'
import { auth } from './service'

export const authRouter = new Hono().on(['GET', 'POST'], '/api/auth/*', (c) =>
  auth.handler(c.req.raw),
)
