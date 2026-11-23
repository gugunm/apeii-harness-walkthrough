import { Hono } from 'hono'
import { corsMiddleware } from './middleware/cors'
import { authRouter } from './module/auth/router'
import { chatRouter } from './module/chat/router'
import { billRouter } from './module/bill/router'
import { documentRouter } from './module/document/router'
import { eventRouter } from './module/event/router'
import { expenseRouter } from './module/expense/router'
import { familyRouter } from './module/family/router'
import { reminderRouter } from './module/reminder/router'
import { taskRouter } from './module/task/router'
import { pushTokenRouter } from './module/push-token/router'
import { mcpTokenRouter } from './module/mcp-token/router'
import { mcpRouter } from './module/mcp/router'

export const app = new Hono()

app.use('/api/*', corsMiddleware)

app.route('/', authRouter)
app.route('/', familyRouter)
app.route('/', chatRouter)
app.route('/', billRouter)
app.route('/', documentRouter)
app.route('/', expenseRouter)
app.route('/', eventRouter)
app.route('/', taskRouter)
app.route('/', reminderRouter)
app.route('/', pushTokenRouter)
app.route('/', mcpTokenRouter)
app.route('/', mcpRouter)

app.get('/', (c) => c.text('ok'))
