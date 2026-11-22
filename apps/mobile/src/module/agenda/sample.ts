// Sample data until the task API is wired (milestone 7).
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
