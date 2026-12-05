// Tunjuk (atau cabut) admin: admin bisa membuka kunci akun guru di halaman /admin.
//   npm run jadikan-admin -- <username>          → jadikan admin
//   npm run jadikan-admin -- <username> --cabut  → kembalikan jadi guru biasa
// Membaca DATABASE_URL dari .env.local (lewat node --env-file). Tidak ada cara lain menjadi admin:
// kolom role tidak bisa diubah lewat aplikasi maupun API Better Auth.
import { neon } from '@neondatabase/serverless'

const [username, flag] = process.argv.slice(2)
if (!username || (flag && flag !== '--cabut')) {
  console.error('Pakai: npm run jadikan-admin -- <username> [--cabut]')
  process.exit(1)
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL belum diatur (.env.local).')
  process.exit(1)
}
const sql = neon(url)
const role = flag === '--cabut' ? 'guru' : 'admin'
const rows = await sql`UPDATE "user" SET role = ${role} WHERE username = ${username.trim().toLowerCase()} RETURNING username, email`
if (rows.length === 0) {
  console.error(`Username "${username}" tidak ditemukan.`)
  process.exit(1)
}
console.log(`@${rows[0].username} (${rows[0].email}) sekarang: ${role}.`)
