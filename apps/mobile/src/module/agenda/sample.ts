// Sample data until the bill, event and task APIs are wired (milestones 3, 6 and 7).
export type Group = 'Overdue' | 'Today' | 'Later'

export type Task = {
  id: number
  title: string
  who: string
  due: string
  group: Group
  repeat?: string
  private?: boolean
  amount?: string
  sourceDoc?: number
  reminders: string[]
  done: boolean
}

export type Bill = {
  id: number
  title: string
  amount: string
  due: string
  payer: string
  category: string
  repeat: string
  paid: boolean
  soon: string
  sourceDoc?: number
  reminders: string[]
  past: string[]
}

export type CalendarEvent = {
  id: number
  title: string
  date: string
  time: string
  who: string
  reminders: string[]
}

export const sampleTasks: Task[] = [
  {
    id: 1,
    title: 'Return library book',
    who: 'Dika',
    due: '17 Nov',
    group: 'Overdue',
    reminders: ['17 Nov 08:00'],
    done: false,
  },
  {
    id: 2,
    title: 'Take out the trash',
    who: 'Dika',
    due: 'Mon 23 Nov',
    group: 'Today',
    repeat: 'every Monday',
    reminders: ['Mon 23 Nov 08:00'],
    done: false,
  },
  {
    id: 3,
    title: 'Pay school trip',
    who: 'Mom',
    due: '1 Dec',
    group: 'Later',
    amount: 'Rp150.000',
    sourceDoc: 1,
    reminders: ['28 Nov 08:00', '1 Dec 08:00'],
    done: false,
  },
  {
    id: 4,
    title: 'Book dentist',
    who: 'Dad',
    due: '3 Dec',
    group: 'Later',
    private: true,
    reminders: ['3 Dec 08:00'],
    done: false,
  },
]

export const sampleBills: Bill[] = [
  {
    id: 1,
    title: 'Electricity',
    amount: 'Rp420.000',
    due: '20 Nov',
    payer: 'Mom',
    category: 'Utilities',
    repeat: 'monthly, 20th',
    paid: false,
    soon: 'Overdue',
    sourceDoc: 2,
    reminders: ['17 Nov 08:00', '20 Nov 08:00'],
    past: ['Oct: paid 19 Oct', 'Sep: paid 20 Sep'],
  },
  {
    id: 2,
    title: 'Internet',
    amount: 'Rp350.000',
    due: '30 Nov',
    payer: 'Dad',
    category: 'Utilities',
    repeat: 'monthly, 31st',
    paid: false,
    soon: 'Due in 7 days',
    reminders: ['27 Nov 08:00', '30 Nov 08:00'],
    past: ['Oct: paid 30 Oct'],
  },
  {
    id: 3,
    title: 'Water',
    amount: 'Rp120.000',
    due: '25 Nov',
    payer: 'Mom',
    category: 'Utilities',
    repeat: 'monthly, 25th',
    paid: true,
    soon: '',
    reminders: [],
    past: ['Nov: paid 22 Nov', 'Oct: paid 25 Oct'],
  },
]

export const sampleEvents: CalendarEvent[] = [
  {
    id: 1,
    title: 'School trip',
    date: 'Sat 5 Dec',
    time: 'All day',
    who: 'Dika',
    reminders: ['5 Dec 08:00'],
  },
  {
    id: 2,
    title: 'Parent meeting',
    date: 'Wed 9 Dec',
    time: '19:00',
    who: 'Mom, Dad',
    reminders: ['9 Dec 08:00'],
  },
]
