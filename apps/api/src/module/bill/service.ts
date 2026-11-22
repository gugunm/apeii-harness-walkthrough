import { billPayments, bills, db, families } from '@apeii/db'
import { and, eq, inArray, or } from 'drizzle-orm'
import type { CreateBillInput } from './schema'

export type BillView = {
  id: string
  name: string
  amount: number
  repeat: string
  /** Due date of the current period (YYYY-MM-DD). */
  dueDate: string
  paid: boolean
  paidAt: string | null
}

export type PayBillResult =
  | { ok: true; bill: BillView }
  | { ok: false; reason: 'not-found' | 'already-paid' }

/** Monthly due date: `dueDay`, or the last day of the month when the month is shorter. */
export function dueDateFor(year: number, month: number, dueDay: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const day = Math.min(dueDay, lastDay)

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Today as YYYY-MM-DD in the family's timezone. */
function todayIn(timezone: string, now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now)
}

function currentPeriod(bill: typeof bills.$inferSelect, today: string): string {
  if (bill.repeat === 'once') {
    return bill.dueDate ?? today
  }

  const [year, month] = today.split('-').map(Number)

  return dueDateFor(year, month, bill.dueDay ?? 1)
}

function visibleTo(memberId: string) {
  return or(eq(bills.visibility, 'shared'), eq(bills.createdBy, memberId))
}

async function familyToday(familyId: string, now: Date): Promise<string> {
  const [family] = await db
    .select({ timezone: families.timezone })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1)

  return todayIn(family?.timezone ?? 'Asia/Jakarta', now)
}

function toView(
  bill: typeof bills.$inferSelect,
  period: string,
  paidAt: Date | undefined,
): BillView {
  return {
    id: bill.id,
    name: bill.name,
    amount: bill.amount,
    repeat: bill.repeat,
    dueDate: period,
    paid: paidAt !== undefined,
    paidAt: paidAt?.toISOString() ?? null,
  }
}

export async function createBill(
  familyId: string,
  memberId: string,
  input: CreateBillInput,
  now = new Date(),
): Promise<BillView> {
  const [bill] = await db
    .insert(bills)
    .values({
      familyId,
      createdBy: memberId,
      name: input.name,
      amount: input.amount,
      repeat: input.repeat,
      dueDay: input.repeat === 'monthly' ? input.dueDay : null,
      dueDate: input.repeat === 'once' ? input.dueDate : null,
      visibility: input.visibility,
    })
    .returning()

  return toView(bill, currentPeriod(bill, await familyToday(familyId, now)), undefined)
}

/** Active bills the member can see, each with its current period and whether it is paid. */
export async function listBills(
  familyId: string,
  memberId: string,
  now = new Date(),
): Promise<BillView[]> {
  const rows = await db
    .select()
    .from(bills)
    .where(and(eq(bills.familyId, familyId), eq(bills.active, true), visibleTo(memberId)))
    .orderBy(bills.createdAt)

  if (rows.length === 0) {
    return []
  }

  const today = await familyToday(familyId, now)
  const payments = await db
    .select()
    .from(billPayments)
    .where(
      and(
        eq(billPayments.familyId, familyId),
        inArray(
          billPayments.billId,
          rows.map((r) => r.id),
        ),
      ),
    )

  return rows
    .map((bill) => {
      const period = currentPeriod(bill, today)
      const payment = payments.find((p) => p.billId === bill.id && p.period === period)

      return toView(bill, period, payment?.paidAt)
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

export async function payBill(
  familyId: string,
  memberId: string,
  billId: string,
  amount?: number,
  now = new Date(),
): Promise<PayBillResult> {
  const [bill] = await db
    .select()
    .from(bills)
    .where(
      and(
        eq(bills.id, billId),
        eq(bills.familyId, familyId),
        eq(bills.active, true),
        visibleTo(memberId),
      ),
    )
    .limit(1)

  if (!bill) {
    return { ok: false, reason: 'not-found' }
  }

  const period = currentPeriod(bill, await familyToday(familyId, now))
  const [payment] = await db
    .insert(billPayments)
    .values({
      familyId,
      billId,
      period,
      amount: amount ?? bill.amount,
      paidAt: now,
      paidBy: memberId,
    })
    .onConflictDoNothing()
    .returning()

  if (!payment) {
    return { ok: false, reason: 'already-paid' }
  }

  return { ok: true, bill: toView(bill, period, payment.paidAt) }
}
