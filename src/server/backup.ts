// Ekspor seluruh data milik guru yang sedang masuk menjadi satu objek JSON (salinan cadangan).
// Isi: semua murid (aktif DAN terarsip), semua setoran beserta semua nilainya, dan pengaturan.
// Semua query difilter teacher_id dari sesi. Tidak ada unggahan ke mana pun: hasilnya langsung
// dikirim sebagai unduhan ke perangkat guru oleh GET /api/export.
import { asc, eq } from 'drizzle-orm'
import { db } from '#/server/db'
import { sessions, students, user } from '#/server/schema'
import { getOrCreateSettings, markBackup } from '#/server/settings'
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

  const data = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    exportedOn: jakartaDate(exportedAt),
    timeZone: WEEK_TIME_ZONE,
    note: 'Salinan data Ngaji Progress untuk disimpan sendiri oleh guru. Berkas ini tidak diunggah ke mana pun.',
    teacher: { username: akun[0]?.username ?? null, displayName: setelan.displayName },
    settings: {
      displayName: setelan.displayName,
      theme: setelan.theme,
      lastBackupAt: exportedAt.toISOString(), // ekspor ini sendiri adalah cadangan terakhir
    },
    counts: {
      students: murid.length,
      activeStudents: murid.filter((s) => s.archivedAt === null).length,
      archivedStudents: murid.filter((s) => s.archivedAt !== null).length,
      sessions: setoran.length,
    },
    students: murid.map(({ teacherId: _t, ...s }) => ({
      ...s,
      archivedAt: iso(s.archivedAt),
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
    sessions: setoran.map(({ teacherId: _t, ...s }) => ({
      ...s,
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
  }

  // Berkas sudah lengkap tersusun → catat waktu cadangan terakhir.
  await markBackup(teacherId, exportedAt)
  return { data, exportedAt, filename: `ngaji-progress-cadangan-${data.exportedOn}.json` }
}
