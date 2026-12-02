// Ekspor seluruh data milik guru yang sedang masuk menjadi satu objek JSON (salinan cadangan).
// Isi: semua murid (aktif DAN terarsip), semua setoran beserta semua nilainya, dan pengaturan.
// Semua query difilter teacher_id dari sesi (tidak pernah dari body/query/URL). Sebagai lapis kedua,
// setoran hanya ikut bila murid pemiliknya juga milik guru ini. Tidak ada unggahan ke mana pun:
// hasilnya langsung dikirim sebagai unduhan ke perangkat guru oleh GET /api/export. Waktu cadangan
// terakhir TIDAK dicatat di sini, melainkan oleh POST /api/settings/backup setelah browser selesai
// menerima berkas (jadi unduhan yang putus di tengah jalan tidak dihitung sebagai cadangan).
import { asc, eq } from 'drizzle-orm'
import { db } from '#/server/db'
import { sessions, students, user } from '#/server/schema'
import { getOrCreateSettings } from '#/server/settings'
import { WEEK_TIME_ZONE, jakartaDate } from '#/server/week'

export const BACKUP_FORMAT = 'ngaji-progress-cadangan'
export const BACKUP_VERSION = 1

const iso = (d: Date | null) => (d ? d.toISOString() : null)

export async function exportTeacherData(teacherId: string) {
  const exportedAt = new Date()
  const [akun, setelan, murid, setoran] = await Promise.all([
    db.select({ username: user.username }).from(user).where(eq(user.id, teacherId)).limit(1),
    getOrCreateSettings(teacherId),
    db
      .select()
      .from(students)
      .where(eq(students.teacherId, teacherId))
      .orderBy(asc(students.createdAt), asc(students.id)),
    db
      .select()
      .from(sessions)
      .where(eq(sessions.teacherId, teacherId))
      .orderBy(asc(sessions.sessionDate), asc(sessions.createdAt), asc(sessions.id)),
  ])

  const muridMilik = murid.filter((s) => s.teacherId === teacherId)
  const muridIds = new Set(muridMilik.map((s) => s.id))
  const setoranMilik = setoran.filter((s) => s.teacherId === teacherId && muridIds.has(s.studentId))

  const data = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    exportedOn: jakartaDate(exportedAt),
    timeZone: WEEK_TIME_ZONE,
    note: 'Salinan data untuk disimpan sendiri oleh guru. Berkas ini tidak diunggah ke mana pun.',
    teacher: { username: akun[0]?.username ?? null, displayName: setelan.displayName },
    settings: {
      displayName: setelan.displayName,
      theme: setelan.theme,
      lastBackupAt: iso(setelan.lastBackupAt), // cadangan sebelum berkas ini
    },
    counts: {
      students: muridMilik.length,
      activeStudents: muridMilik.filter((s) => s.archivedAt === null).length,
      archivedStudents: muridMilik.filter((s) => s.archivedAt !== null).length,
      sessions: setoranMilik.length,
    },
    students: muridMilik.map(({ teacherId: _t, ...s }) => ({
      ...s,
      archivedAt: iso(s.archivedAt),
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
    sessions: setoranMilik.map(({ teacherId: _t, ...s }) => ({
      ...s,
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
  }

  return { data, exportedAt, filename: `cadangan-ngaji-${data.exportedOn}.json` }
}
