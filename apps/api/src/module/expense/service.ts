import { categories, db, expenses } from '@apeii/db'
import { and, desc, eq, gte, lte, or, sql } from 'drizzle-orm'
import { dayIn, familyTimezone } from '../family/service'
import type { CreateExpenseInput, ListExpensesInput } from '@apeii/plugin-expense'

export type ExpenseView = {
  id: string
  amount: number
  spentOn: string
  category: string | null
  note: string | null
  visibility: string
}

function sameName(familyId: string, name: string) {
  return and(eq(categories.familyId, familyId), sql`lower(${categories.name}) = lower(${name})`)
}

/** The family's category with this name (any case); created when it does not exist yet. */
async function findOrCreateCategory(familyId: string, name: string) {
  const [existing] = await db.select().from(categories).where(sameName(familyId, name)).limit(1)

  if (existing) {
    return { category: existing, created: false }
  }

  const [created] = await db
    .insert(categories)
    .values({ familyId, name })
    .onConflictDoNothing()
    .returning()

  if (created) {
    return { category: created, created: true }
  }

  // A concurrent request created it first.
  const [raced] = await db.select().from(categories).where(sameName(familyId, name)).limit(1)

  return { category: raced, created: false }
}

function visibleTo(memberId: string) {
  return or(eq(expenses.visibility, 'shared'), eq(expenses.createdBy, memberId))
}

export async function createExpense(
  familyId: string,
  memberId: string,
  input: CreateExpenseInput,
  now = new Date(),
  // The receipt the expense was read from (document intake); the agent's tool never sets it.
  documentId?: string,
): Promise<ExpenseView & { categoryCreated: boolean }> {
  const found = input.category ? await findOrCreateCategory(familyId, input.category) : null
  const spentOn = input.spentOn ?? dayIn(await familyTimezone(familyId), now)
  const [row] = await db
    .insert(expenses)
    .values({
      familyId,
      categoryId: found?.category.id,
      amount: input.amount,
      spentOn,
      note: input.note,
      spentBy: memberId,
      createdBy: memberId,
      documentId,
      visibility: input.visibility,
    })
    .returning()

  return {
    id: row.id,
    amount: row.amount,
    spentOn: row.spentOn,
    category: found?.category.name ?? null,
    note: row.note,
    visibility: row.visibility,
    categoryCreated: found?.created ?? false,
  }
}

/** Expenses the member can see, newest first, with their sum. Date range is inclusive. */
export async function listExpenses(familyId: string, memberId: string, filter: ListExpensesInput) {
  const rows = await db
    .select({
      id: expenses.id,
      amount: expenses.amount,
      spentOn: expenses.spentOn,
      category: categories.name,
      note: expenses.note,
      visibility: expenses.visibility,
    })
    .from(expenses)
    .leftJoin(categories, eq(categories.id, expenses.categoryId))
    .where(
      and(
        eq(expenses.familyId, familyId),
        visibleTo(memberId),
        filter.from ? gte(expenses.spentOn, filter.from) : undefined,
        filter.to ? lte(expenses.spentOn, filter.to) : undefined,
        filter.category ? sql`lower(${categories.name}) = lower(${filter.category})` : undefined,
      ),
    )
    .orderBy(desc(expenses.spentOn), desc(expenses.createdAt))

  return {
    expenses: rows satisfies ExpenseView[],
    total: rows.reduce((sum, r) => sum + r.amount, 0),
  }
}
