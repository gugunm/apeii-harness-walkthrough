import { serve } from '@hono/node-server'
import { app } from './app'
import { startReminderScheduler } from './module/reminder/scheduler'

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) })
startReminderScheduler()
