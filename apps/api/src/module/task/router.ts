import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { requireFamily, type FamilyEnv } from '../../middleware/family-guard'
import { createTaskSchema, listTasksSchema, taskIdParamSchema } from '@apeii/plugin-task'
import { completeTask, createTask, listTasks } from './service'

export const taskRouter = new Hono<FamilyEnv>()

taskRouter.get('/api/tasks', requireFamily(), zValidator('query', listTasksSchema), async (c) => {
  return c.json(await listTasks(c.get('familyId'), c.get('memberId'), c.req.valid('query')))
})

taskRouter.post('/api/tasks', requireFamily(), zValidator('json', createTaskSchema), async (c) => {
  const result = await createTask(c.get('familyId'), c.get('memberId'), c.req.valid('json'))

  if (!result.ok) {
    return c.json({ error: result.reason }, 400)
  }

  return c.json(result.task, 201)
})

taskRouter.post(
  '/api/tasks/:id/complete',
  requireFamily(),
  zValidator('param', taskIdParamSchema),
  async (c) => {
    const result = await completeTask(c.get('familyId'), c.get('memberId'), c.req.valid('param').id)

    if (!result.ok) {
      return c.json({ error: result.reason }, result.reason === 'not-found' ? 404 : 409)
    }

    return c.json({ ...result.task, next: result.next })
  },
)
