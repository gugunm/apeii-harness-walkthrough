import { Hono } from 'hono'
import { corsMiddleware } from './middleware/cors'
import { authRouter } from './module/auth/router'
import { chatRouter } from './module/chat/router'
import { billRouter } from './module/bill/router'
import { familyRouter } from './module/family/router'

export const app = new Hono()

app.use('/api/*', corsMiddleware)

app.route('/', authRouter)
app.route('/', familyRouter)
app.route('/', chatRouter)
app.route('/', billRouter)

app.get('/', (c) => c.text('ok'))
