import type { CreateBillInput } from './schema'

/** What the host app must provide for the bill tools. The tools never touch data themselves. */
export type BillService = {
  createBill(familyId: string, memberId: string, input: CreateBillInput): Promise<unknown>
  listBills(familyId: string, memberId: string): Promise<unknown>
  payBill(
    familyId: string,
    memberId: string,
    billId: string,
    amount?: number,
  ): Promise<{ ok: true; bill: unknown } | { ok: false; reason: string }>
}
