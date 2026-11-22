import { createTool } from '@apeii/agents'
import { createExpenseSchema, listExpensesSchema } from './schema'
import { createExpense, listExpenses } from './service'

/** Expense tools for one chat. They close over the caller's family and member, never over model input. */
export function expenseTools(familyId: string, memberId: string) {
  const addExpense = createTool({
    name: 'add_expense',
    description:
      'Record money spent. amount is whole Rupiah. spentOn is YYYY-MM-DD and defaults to today. category is optional; an unknown one is created (categoryCreated tells you, so name it in your reply). note is e.g. the shop.',
    inputSchema: createExpenseSchema,
    execute: (input) => createExpense(familyId, memberId, input),
  })

  const listExpensesTool = createTool({
    name: 'list_expenses',
    description:
      'List expenses, newest first, with their total in Rupiah. Optional filters: from and to (YYYY-MM-DD, inclusive) and category. Work out dates like "this week" from today in the run context.',
    inputSchema: listExpensesSchema,
    execute: (input) => listExpenses(familyId, memberId, input),
  })

  return [addExpense, listExpensesTool]
}
