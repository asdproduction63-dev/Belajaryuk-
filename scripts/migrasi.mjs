// Jalankan berkas migrasi SQL dari folder drizzle/ ke database.
//   npm run migrasi -- drizzle/0002_kunci_login.sql [berkas lain …]
//   npm run migrasi:semua          → 0002, 0003, 0004 berurutan
// Database diambil dari .env.local. Ke database lain (mis. produksi): isi DATABASE_URL_UNPOOLED di
// terminal lebih dulu; nilai di terminal mengalahkan .env.local. Berkas migrasi memakai
// IF NOT EXISTS, jadi aman dijalankan ulang.
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

const files = process.argv.slice(2)
if (files.length === 0) {
  console.error('Pakai: npm run migrasi -- drizzle/<berkas>.sql [berkas lain …]')
  process.exit(1)
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL belum diatur (.env.local).')
  process.exit(1)
}
const sql = neon(url)
// Hanya nama host (tanpa kata sandi), supaya jelas database mana yang sedang dimigrasi.
console.log('Database:', new URL(url).host)
for (const file of files) {
  console.log('—', file)
  const statements = readFileSync(file, 'utf8')
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean)
  for (const s of statements) {
    await sql.query(s)
    console.log('  ✓', s.split('\n')[0].slice(0, 90))
  }
}
console.log('Selesai.')
