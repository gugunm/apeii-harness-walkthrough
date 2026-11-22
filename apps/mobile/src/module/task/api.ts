import { apiFetch } from '../api/client'

export type Task = {
  id: string
  title: string
  assignee: string | null
  /** YYYY-MM-DD, null when the task has no due date. */
  dueDate: string | null
  repeat: 'none' | 'daily' | 'weekly' | 'monthly'
  /** Weekday name for weekly, day of month for monthly. */
  repeatOn: string | number | null
  status: 'open' | 'done'
  visibility: 'shared' | 'private'
}

export type Group = 'Overdue' | 'Today' | 'Later'

export function getTasks(status: 'open' | 'done'): Promise<Task[]> {
  return apiFetch<Task[]>(`/api/tasks?status=${status}`)
}

export function completeTask(id: string): Promise<Task & { next: Task | null }> {
  return apiFetch(`/api/tasks/${id}/complete`, { method: 'POST' })
}

/** Today on the device as YYYY-MM-DD. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA').format(new Date())
}

export function groupOf(task: Task): Group {
  const now = today()

  if (task.dueDate && task.dueDate < now) return 'Overdue'

  return task.dueDate === now ? 'Today' : 'Later'
}

/** "Every day", "Every Monday", "Monthly on the 31st"; null for a one-off task. */
export function repeatLabel(task: Task): string | null {
  if (task.repeat === 'daily') return 'Every day'

  if (task.repeat === 'weekly' && typeof task.repeatOn === 'string') {
    return `Every ${task.repeatOn.charAt(0).toUpperCase()}${task.repeatOn.slice(1)}`
  }

  return task.repeat === 'monthly' ? `Monthly on day ${task.repeatOn}` : null
}
