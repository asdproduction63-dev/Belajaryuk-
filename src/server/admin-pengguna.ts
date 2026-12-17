// Statistik pengguna untuk halaman /admin/pengguna (khusus admin; pemanggil wajib requireAdmin).
// Hanya membaca. Akun uji otomatis (username diawali "qa_") dipisahkan dari hitungan utama
// supaya angka tidak tercampur data pengujian.
import { desc, sql } from 'drizzle-orm'
import { db } from '#/server/db'
import { user } from '#/server/schema'

export interface AkunPengguna {
  id: string
  username: string | null
  memberId: string | null
  name: string
  email: string
  role: string
  akunUji: boolean
  terkunci: boolean
  terdaftar: string
  terakhirMasuk: string | null
  setoranTerakhir: string | null
  muridAktif: number
  jumlahSetoran: number
}

export interface RingkasanPengguna {
  totalAkun: number
  akunUji: number
  admin: number
  aktif7Hari: number
  aktif30Hari: number
  baruBulanIni: number
  totalMuridAktif: number
  totalSetoran: number
  akun: AkunPengguna[]
}

const HARI = 24 * 60 * 60 * 1000

// Ditulis lengkap: di dalam subquery, ${user.id} dirender sebagai "id" saja dan akan merujuk ke tabel subquery.
const uid = sql.raw('"user"."id"')

export async function ringkasanPengguna(): Promise<RingkasanPengguna> {
  const rows = await db
    .select({
      id: user.id,
      username: user.username,
      memberId: user.memberId,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      terkunci: sql<boolean>`${user.loginNeedsAdmin} OR coalesce(${user.loginLockedUntil} > now(), false)`,
      // Waktu dikembalikan sebagai teks ISO agar zona waktunya tidak ditafsir ulang driver.
      // Kolom last_login_at baru ada sejak fitur ini; sesi yang masih tersimpan jadi cadangan untuk login lama.
      terakhirMasuk: sql<string | null>`to_char(greatest(${user.lastLoginAt}, (SELECT max(s.created_at) FROM "session" s WHERE s.user_id = ${uid})), 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
      setoranTerakhir: sql<string | null>`(SELECT to_char(max(x.created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') FROM sessions x WHERE x.teacher_id = ${uid})`,
      muridAktif: sql<number>`(SELECT count(*)::int FROM students m WHERE m.teacher_id = ${uid} AND m.archived_at IS NULL)`,
      jumlahSetoran: sql<number>`(SELECT count(*)::int FROM sessions x WHERE x.teacher_id = ${uid})`,
    })
    .from(user)
    .orderBy(desc(user.createdAt))

  const akun: AkunPengguna[] = rows.map((r) => ({
    id: r.id,
    username: r.username,
    memberId: r.memberId,
    name: r.name,
    email: r.email,
    role: r.role,
    akunUji: (r.username ?? '').startsWith('qa_'),
    terkunci: Boolean(r.terkunci),
    terdaftar: r.createdAt.toISOString(),
    terakhirMasuk: r.terakhirMasuk,
    setoranTerakhir: r.setoranTerakhir,
    muridAktif: Number(r.muridAktif),
    jumlahSetoran: Number(r.jumlahSetoran),
  }))

  const nyata = akun.filter((a) => !a.akunUji)
  const now = Date.now()
  // Aktif = pernah masuk ATAU mencatat setoran dalam rentang itu.
  const aktifDalam = (hari: number) =>
    nyata.filter((a) =>
      [a.terakhirMasuk, a.setoranTerakhir].some((t) => t !== null && now - new Date(t).getTime() <= hari * HARI),
    ).length
  const awalBulan = new Date()
  awalBulan.setDate(1)
  awalBulan.setHours(0, 0, 0, 0)

  return {
    totalAkun: nyata.length,
    akunUji: akun.length - nyata.length,
    admin: nyata.filter((a) => a.role === 'admin').length,
    aktif7Hari: aktifDalam(7),
    aktif30Hari: aktifDalam(30),
    baruBulanIni: nyata.filter((a) => new Date(a.terdaftar) >= awalBulan).length,
    totalMuridAktif: nyata.reduce((n, a) => n + a.muridAktif, 0),
    totalSetoran: nyata.reduce((n, a) => n + a.jumlahSetoran, 0),
    akun,
  }
}
