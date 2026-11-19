// Sample data until the document API is wired (milestone 9).
export type DocKind = 'school' | 'bill' | 'other' | 'note'
export type DocStatus = 'Needs approval' | 'Reading' | 'Saved' | 'Failed'

export type ProposalDraft = {
  id: number
  kind: 'Event' | 'Task'
  title: string
  date: string
  amount: string
  who: string
}

export type Doc = {
  id: number
  title: string
  kind: DocKind
  who: string
  date: string
  status: DocStatus
  proposal?: ProposalDraft[]
  created?: string[]
  text: string
}

export const sampleDocs: Doc[] = [
  {
    id: 1,
    title: 'School trip letter',
    kind: 'school',
    who: 'Dika',
    date: '18 Nov',
    status: 'Needs approval',
    proposal: [
      { id: 1, kind: 'Event', title: 'School trip', date: '5 Dec 2026', amount: '', who: 'Dika' },
      {
        id: 2,
        kind: 'Task',
        title: 'Pay school trip',
        date: '1 Dec 2026',
        amount: '150.000',
        who: 'Mom',
      },
    ],
    text: 'Dear parents, the class trip is on Saturday 5 December. Please pay Rp150.000 by 1 December.',
  },
  {
    id: 2,
    title: 'PLN electricity bill',
    kind: 'bill',
    who: 'Mom',
    date: '17 Nov',
    status: 'Reading',
    text: '',
  },
  {
    id: 3,
    title: 'Indomaret receipt',
    kind: 'other',
    who: 'Sari',
    date: '12 Nov',
    status: 'Saved',
    created: ['Expense: Rp85.000, groceries'],
    text: 'Indomaret. Total Rp85.000.',
  },
  {
    id: 4,
    title: 'Wi-Fi password',
    kind: 'note',
    who: 'Mom',
    date: '10 Nov',
    status: 'Saved',
    text: 'The Wi-Fi password is hello123.',
  },
  {
    id: 5,
    title: 'IMG_2031.jpg',
    kind: 'other',
    who: 'Dad',
    date: '9 Nov',
    status: 'Failed',
    text: '',
  },
]
