// Koneksi Neon Postgres (driver HTTP serverless) + Drizzle ORM.
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from '#/server/schema'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL belum diatur.')
}

export const db = drizzle({ client: neon(databaseUrl), schema })
