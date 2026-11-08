import { serve } from '@hono/node-server'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { authRouter } from './module/auth/router'

const app = new Hono()

app.route('/', authRouter)

app.get('/', (c) => c.text('ok'))

app.post('/hello', zValidator('json', z.object({ name: z.string() })), (c) =>
  c.json({ message: `hello ${c.req.valid('json').name}` }),
)

serve({ fetch: app.fetch, port: 3000 })
