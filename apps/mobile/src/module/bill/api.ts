import { apiFetch } from '../api/client'

export type Bill = {
  id: string
  name: string
  amount: number
  repeat: 'once' | 'monthly'
  /** Due date of the current period, YYYY-MM-DD. */
  dueDate: string
  paid: boolean
  paidAt: string | null
}

export function getBills(): Promise<Bill[]> {
  return apiFetch<Bill[]>('/api/bills')
}

export function payBill(id: string): Promise<Bill> {
  return apiFetch<Bill>(`/api/bills/${id}/pay`, { method: 'POST', body: {} })
}

export function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`
}

/** 2026-11-30 -> "30 Nov". */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

/** Status badge for an unpaid bill, compared with today on the device. */
export function dueLabel(bill: Bill): { text: string; overdue: boolean } {
  const today = new Intl.DateTimeFormat('en-CA').format(new Date())

  if (bill.dueDate < today) return { text: 'Overdue', overdue: true }

  if (bill.dueDate === today) return { text: 'Due today', overdue: false }

  const days = Math.round((Date.parse(bill.dueDate) - Date.parse(today)) / 86_400_000)

  return { text: `In ${days} days`, overdue: false }
}
