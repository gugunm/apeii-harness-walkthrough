import { apiFetch } from '../api/client'

export type Reminder = {
  id: string
  text: string
  /** Day, YYYY-MM-DD, and time, HH:mm, in the family's timezone. */
  date: string
  time: string
  recipients: string[]
  /** What it belongs to; null for a plain reminder. */
  source: 'bill' | 'event' | 'task' | null
  sourceId: string | null
}

export function getReminders(): Promise<Reminder[]> {
  return apiFetch<Reminder[]>('/api/reminders')
}

export function deleteReminder(id: string): Promise<void> {
  return apiFetch<void>(`/api/reminders/${id}`, { method: 'DELETE' })
}
