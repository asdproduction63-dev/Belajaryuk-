// Nama tampilan guru untuk laporan dan tampilan lain.
// Sumber utama: settings.display_name (diisi guru di halaman Pengaturan). Bila belum diisi,
// cadangannya username akun (kolom display_username / username dari plugin username Better Auth).
// Dibaca langsung dari database setiap kali dipanggil, jadi nama baru langsung terlihat di laporan
// tanpa perlu masuk ulang. Alamat email TIDAK PERNAH dipakai sebagai nama tampilan.
import { eq } from 'drizzle-orm'
import { db } from '#/server/db'
import { settings, user } from '#/server/schema'

/** Nama tampilan guru yang sedang masuk (teacherId dari requireSession, bukan dari URL/body). */
export async function getTeacherDisplayName(teacherId: string): Promise<string> {
  const [row] = await db
    .select({
      displayName: settings.displayName,
      username: user.username,
      displayUsername: user.displayUsername,
    })
    .from(user)
    .leftJoin(settings, eq(settings.teacherId, user.id))
    .where(eq(user.id, teacherId))
    .limit(1)
  return row?.displayName?.trim() || row?.displayUsername || row?.username || 'Guru'
}
