import { createTool, type PluginCaller } from '@apeii/plugins-client'
import { z } from 'zod'
import { createTaskSchema, listTasksSchema } from './schema'
import type { TaskService } from './contract'

/** Task tools for one chat. They close over the caller's family and member, never over model input; the host provides the service. */
export function createTools({ familyId, memberId }: PluginCaller, service: TaskService) {
  const addTask = createTool({
    name: 'add_task',
    description:
      'Add a task or chore. assignee is a family member display name (defaults to the requester). dueDate is YYYY-MM-DD (resolve "tomorrow", "Saturday" from today in the run context). For a repeating task set repeat daily, weekly (with weekday) or monthly (with monthDay); the first due date is then worked out. If it returns unknown-assignee or ambiguous-assignee, create nothing: ask the user which member they mean, listing the names, then call again. If the user gave no usable date for something that needs one, ask first.',
    inputSchema: createTaskSchema,
    execute: async (input) => {
      const result = await service.createTask(familyId, memberId, input)

      return result.ok ? result.task : result
    },
  })

  const listTasksTool = createTool({
    name: 'list_tasks',
    description:
      'List tasks, open by default. Filters: status (open or done), assignee (member name), from and to (due date range, YYYY-MM-DD, inclusive). For "what is Dika supposed to do today?" use assignee Dika and from and to both today.',
    inputSchema: listTasksSchema,
    execute: (input) => service.listTasks(familyId, memberId, input),
  })

  const completeTaskTool = createTool({
    name: 'complete_task',
    description:
      'Mark an open task done by its title (part of the title is enough). If it returns ambiguous, ask the user which of the candidates they mean (add assignee to narrow it); if not-found, tell them there is no such open task. Completing a repeating task creates its next occurrence.',
    inputSchema: z.object({
      title: z.string().trim().min(1).max(100),
      assignee: z.string().trim().min(1).max(60).optional(),
    }),
    execute: async ({ title, assignee }) => {
      const result = await service.completeTaskByTitle(familyId, memberId, title, assignee)

      return result.ok ? { ...result.task, next: result.next } : result
    },
  })

  return [addTask, listTasksTool, completeTaskTool]
}
