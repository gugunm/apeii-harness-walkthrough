export type Member = { id: number; name: string; role: 'parent' | 'member'; login: boolean }

// Sample data until the family API is wired (tickets 1.3 and 1.4).
export const sampleMembers: Member[] = [
  { id: 1, name: 'Mom', role: 'parent', login: true },
  { id: 2, name: 'Dad', role: 'parent', login: true },
  { id: 3, name: 'Sari', role: 'member', login: true },
  { id: 4, name: 'Dika', role: 'member', login: false },
]
