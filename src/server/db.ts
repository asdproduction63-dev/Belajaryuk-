// Koneksi PostgreSQL (node-postgres) + Drizzle ORM. Berlaku untuk PostgreSQL di server sendiri
// maupun Neon (lewat alamat koneksi yang sama).
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from '#/server/schema'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL belum diatur.')
}

const pool = new Pool({ connectionString: databaseUrl, max: 5 })
// Koneksi menganggur yang terputus (mis. PostgreSQL di-restart) tidak boleh mematikan aplikasi.
pool.on('error', (e) => console.error('Koneksi database terputus:', e.message))

export const db = drizzle({ client: pool, schema })
