import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'
import { databaseUrl } from './url'

export const db = drizzle(postgres(databaseUrl), { schema })
export * from './schema'
