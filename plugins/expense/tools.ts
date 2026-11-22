import { createTool, type PluginCaller } from '@apeii/plugins-client'
import { createExpenseSchema, listExpensesSchema } from './schema'
import type { ExpenseService } from './contract'

/** Expense tools for one chat. They close over the caller's family and member, never over model input; the host provides the service. */
export function createTools({ familyId, memberId }: PluginCaller, service: ExpenseService) {
  const addExpense = createTool({
    name: 'add_expense',
    description:
      'Record money spent. amount is whole Rupiah. spentOn is YYYY-MM-DD and defaults to today. category is optional; an unknown one is created (categoryCreated tells you, so name it in your reply). note is e.g. the shop.',
    inputSchema: createExpenseSchema,
    execute: (input) => service.createExpense(familyId, memberId, input),
  })

  const listExpensesTool = createTool({
    name: 'list_expenses',
    description:
      'List expenses, newest first, with their total in Rupiah. Optional filters: from and to (YYYY-MM-DD, inclusive) and category. Work out dates like "this week" from today in the run context.',
    inputSchema: listExpensesSchema,
    execute: (input) => service.listExpenses(familyId, memberId, input),
  })

  return [addExpense, listExpensesTool]
}
