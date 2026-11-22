import { createTool } from '@apeii/agents'
import { z } from 'zod'
import { createBillSchema, payBillSchema } from './schema'
import { createBill, listBills, payBill } from './service'

/** Bill tools for one chat. They close over the caller's family and member, never over model input. */
export function billTools(familyId: string, memberId: string) {
  const addBill = createTool({
    name: 'add_bill',
    description:
      'Add a bill. repeat "monthly" needs dueDay (1-31); repeat "once" needs dueDate (YYYY-MM-DD). amount is whole Rupiah.',
    inputSchema: createBillSchema,
    execute: (input) => createBill(familyId, memberId, input),
  })

  const listBillsTool = createTool({
    name: 'list_bills',
    description:
      'List the family bills with the due date of the current period and whether it is paid. Use the returned id for pay_bill.',
    inputSchema: z.object({}),
    execute: () => listBills(familyId, memberId),
  })

  const payBillTool = createTool({
    name: 'pay_bill',
    description:
      'Mark the current period of a bill as paid. billId comes from list_bills; amount only when it differs from the bill amount.',
    inputSchema: payBillSchema.extend({ billId: z.uuid() }),
    execute: async ({ billId, amount }) => {
      const result = await payBill(familyId, memberId, billId, amount)

      return result.ok ? result.bill : { error: result.reason }
    },
  })

  return [addBill, listBillsTool, payBillTool]
}
