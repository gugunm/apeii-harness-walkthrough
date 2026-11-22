import type { CreateExpenseInput, ListExpensesInput } from './schema'

/** What the host app must provide for the expense tools. The tools never touch data themselves. */
export type ExpenseService = {
  createExpense(familyId: string, memberId: string, input: CreateExpenseInput): Promise<unknown>
  listExpenses(familyId: string, memberId: string, input: ListExpensesInput): Promise<unknown>
}
