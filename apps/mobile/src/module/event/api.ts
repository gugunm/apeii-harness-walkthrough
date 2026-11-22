import { apiFetch } from '../api/client'

export type CalendarEvent = {
  id: string
  title: string
  /** First day, YYYY-MM-DD. */
  date: string
  /** HH:mm, null for an all-day event. */
  time: string | null
  endDate: string | null
  endTime: string | null
  allDay: boolean
  location: string | null
  attendee: string | null
}

export function getEvents(): Promise<CalendarEvent[]> {
  return apiFetch<CalendarEvent[]>('/api/events')
}

export function deleteEvent(id: string): Promise<void> {
  return apiFetch<void>(`/api/events/${id}`, { method: 'DELETE' })
}

/** "All day", "09:00", "09:00–10:30", or "All day, until 7 Dec" for a multi-day event. */
export function timeLabel(event: CalendarEvent, formatDay: (day: string) => string): string {
  if (event.allDay) {
    return event.endDate && event.endDate !== event.date
      ? `All day, until ${formatDay(event.endDate)}`
      : 'All day'
  }

  return event.endTime ? `${event.time}–${event.endTime}` : (event.time ?? '')
}
