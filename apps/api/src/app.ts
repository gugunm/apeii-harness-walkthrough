import { Hono } from 'hono'
import { corsMiddleware } from './middleware/cors'
import { authRouter } from './module/auth/router'
import { familyRouter } from './module/family/router'

export const app = new Hono()

app.use('/api/*', corsMiddleware)

app.route('/', authRouter)
app.route('/', familyRouter)

app.get('/', (c) => c.text('ok'))
