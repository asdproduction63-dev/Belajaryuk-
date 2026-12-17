// Kunci akun setelah salah kata sandi berulang.
//
// Aturan (berlaku per akun, dihitung berturut-turut):
// - Salah 3 kali → akun dikunci sementara 15 menit.
// - Setelah kunci sementara habis, salah 3 kali lagi (tanpa sempat login berhasil) → akun dikunci
//   sampai admin membukanya di halaman /admin.
// - Login berhasil mengosongkan semua hitungan.
// - Reset kata sandi (email/WA) TIDAK membuka kunci; hanya admin yang bisa.
// Selama terkunci, percobaan ditolak sebelum kata sandi diperiksa, jadi penyerang tidak bisa
// menebak sandi yang benar dari jawaban server.
//
// Dipanggil dari hook Better Auth di #/server/auth untuk /sign-in/username dan /sign-in/email.
import { and, desc, eq, gt, isNull, lte, or, sql } from 'drizzle-orm'
import { db } from '#/server/db'
import { HttpError } from '#/server/http'
import { user } from '#/server/schema'

export const MAKS_SALAH = 3
export const KUNCI_SEMENTARA_MENIT = 15

export type Identitas = { username: string } | { email: string }

const cocok = (id: Identitas) =>
  'username' in id ? eq(user.username, id.username.trim().toLowerCase()) : eq(user.email, id.email.trim().toLowerCase())

/** Username pemilik ID anggota (angka saja); null bila ID itu tidak ada. */
export async function usernameDariIdAnggota(memberId: string): Promise<string | null> {
  const [row] = await db.select({ username: user.username }).from(user).where(eq(user.memberId, memberId)).limit(1)
  return row?.username ?? null
}

/** ID anggota pemilik akun, untuk disertakan di pesan WhatsApp. */
export async function idAnggotaDari(pemilik: { userId: string } | { nomorWa: string }): Promise<string | null> {
  const [row] = await db
    .select({ memberId: user.memberId })
    .from(user)
    .where('userId' in pemilik ? eq(user.id, pemilik.userId) : eq(user.phoneNumber, pemilik.nomorWa))
    .limit(1)
  return row?.memberId ?? null
}

/** Akun ini hanya boleh masuk dengan ID anggota (bukan username/email)? */
export async function wajibPakaiId(id: Identitas): Promise<boolean> {
  const [row] = await db.select({ wajib: user.loginRequiresId }).from(user).where(cocok(id)).limit(1)
  return row?.wajib ?? false
}

export type StatusKunci = { jenis: 'admin' } | { jenis: 'sementara'; sisaMenit: number } | null

export async function cekKunci(id: Identitas): Promise<StatusKunci> {
  const [row] = await db
    .select({ needsAdmin: user.loginNeedsAdmin, until: user.loginLockedUntil })
    .from(user)
    .where(cocok(id))
    .limit(1)
  if (!row) return null
  if (row.needsAdmin) return { jenis: 'admin' }
  if (row.until && row.until.getTime() > Date.now()) {
    return { jenis: 'sementara', sisaMenit: Math.max(1, Math.ceil((row.until.getTime() - Date.now()) / 60_000)) }
  }
  return null
}

/**
 * Catat satu kata sandi salah. Satu pernyataan UPDATE (atomik), jadi percobaan bersamaan tidak
 * bisa melewati batas. Di Postgres, ekspresi SET membaca nilai baris SEBELUM diubah.
 * Mengembalikan status kunci yang baru terpasang (null bila belum terkunci / akun tidak ada).
 */
export async function catatGagal(id: Identitas): Promise<StatusKunci> {
  const capai = sql`${user.failedLoginCount} + 1 >= ${MAKS_SALAH}`
  const [row] = await db
    .update(user)
    .set({
      failedLoginCount: sql`CASE WHEN ${capai} THEN 0 ELSE ${user.failedLoginCount} + 1 END`,
      loginLockCount: sql`CASE WHEN ${capai} THEN ${user.loginLockCount} + 1 ELSE ${user.loginLockCount} END`,
      loginLockedUntil: sql`CASE WHEN ${capai} AND ${user.loginLockCount} = 0
        THEN now() + make_interval(mins => ${KUNCI_SEMENTARA_MENIT}) ELSE ${user.loginLockedUntil} END`,
      loginNeedsAdmin: sql`CASE WHEN ${capai} AND ${user.loginLockCount} >= 1 THEN true ELSE ${user.loginNeedsAdmin} END`,
      lastFailedLoginAt: sql`now()`,
      // updatedAt sengaja tidak diubah: kolom itu milik profil akun.
      updatedAt: sql`${user.updatedAt}`,
    })
    // Percobaan bersamaan yang lolos cek awal saat akun baru saja terkunci tidak ikut dihitung.
    .where(and(cocok(id), eq(user.loginNeedsAdmin, false), or(isNull(user.loginLockedUntil), lte(user.loginLockedUntil, sql`now()`))))
    .returning({ needsAdmin: user.loginNeedsAdmin, failed: user.failedLoginCount, until: user.loginLockedUntil })
  if (!row || row.failed !== 0) return null
  if (row.needsAdmin) return { jenis: 'admin' }
  return { jenis: 'sementara', sisaMenit: KUNCI_SEMENTARA_MENIT }
}

/** Login berhasil: catat waktunya dan kosongkan hitungan. Kunci admin tidak tersentuh (login tidak sampai ke sini). */
export async function resetHitungan(userId: string): Promise<void> {
  await db
    .update(user)
    .set({
      failedLoginCount: 0,
      loginLockCount: 0,
      loginLockedUntil: null,
      lastLoginAt: sql`now()`,
      updatedAt: sql`${user.updatedAt}`,
    })
    .where(eq(user.id, userId))
}

export function pesanKunci(s: NonNullable<StatusKunci>): string {
  return s.jenis === 'admin'
    ? 'Akun ini dikunci karena kata sandi salah berkali-kali. Hubungi admin untuk membukanya.'
    : `Kata sandi salah ${MAKS_SALAH} kali. Akun dikunci sementara, coba lagi dalam ${s.sisaMenit} menit.`
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function isAdmin(userId: string): Promise<boolean> {
  const [row] = await db.select({ role: user.role }).from(user).where(eq(user.id, userId)).limit(1)
  return row?.role === 'admin'
}

export interface AkunTerkunci {
  id: string
  name: string
  username: string | null
  email: string
  status: 'admin' | 'sementara' | 'percobaan'
  failedLoginCount: number
  loginLockCount: number
  lockedUntil: string | null
  lastFailedLoginAt: string | null
}

/** Akun yang terkunci (admin/sementara) atau punya percobaan gagal yang belum direset. */
export async function daftarAkunBermasalah(): Promise<AkunTerkunci[]> {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      needsAdmin: user.loginNeedsAdmin,
      until: user.loginLockedUntil,
      failed: user.failedLoginCount,
      lockCount: user.loginLockCount,
      lastFailed: user.lastFailedLoginAt,
    })
    .from(user)
    .where(or(eq(user.loginNeedsAdmin, true), gt(user.loginLockedUntil, sql`now()`), gt(user.failedLoginCount, 0), gt(user.loginLockCount, 0)))
    .orderBy(desc(user.loginNeedsAdmin), desc(user.lastFailedLoginAt))
    .limit(200)
  const now = Date.now()
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    username: r.username,
    email: r.email,
    status: r.needsAdmin ? 'admin' : r.until && r.until.getTime() > now ? 'sementara' : 'percobaan',
    failedLoginCount: r.failed,
    loginLockCount: r.lockCount,
    lockedUntil: r.until?.toISOString() ?? null,
    lastFailedLoginAt: r.lastFailed?.toISOString() ?? null,
  }))
}

export async function bukaKunci(userId: string): Promise<void> {
  if (typeof userId !== 'string' || userId.length === 0 || userId.length > 100) throw new HttpError(404, 'Akun tidak ditemukan.')
  const rows = await db
    .update(user)
    .set({ failedLoginCount: 0, loginLockCount: 0, loginLockedUntil: null, loginNeedsAdmin: false, updatedAt: sql`${user.updatedAt}` })
    .where(eq(user.id, userId))
    .returning({ id: user.id })
  if (rows.length === 0) throw new HttpError(404, 'Akun tidak ditemukan.')
}
