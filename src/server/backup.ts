// Ekspor seluruh data milik guru yang sedang masuk menjadi satu objek JSON (salinan cadangan).
// Isi: semua murid (aktif DAN terarsip), semua setoran beserta semua nilainya, dan pengaturan.
// SETIAP query difilter guru pemilik sesi (teacherId dari requireSession, tidak pernah dari
// body/query/URL):
// - akun        : user.id = teacherId (hanya username)
// - pengaturan  : settings.teacher_id = teacherId
// - murid       : students.teacher_id = teacherId
// - setoran     : sessions.teacher_id = teacherId DAN, lewat INNER JOIN ke students, murid setoran itu
//                 juga milik teacherId. Jadi relasi murid tidak bisa membawa data guru lain: setoran
//                 guru ini yang menunjuk murid guru lain tidak ikut, begitu pula setoran guru lain
//                 untuk murid guru ini.
// Hasil query diperiksa sekali lagi di memori (lapis kedua) sebelum dimasukkan ke berkas.
// Tidak ada unggahan ke mana pun:
// hasilnya langsung dikirim sebagai unduhan ke perangkat guru oleh GET /api/export. Waktu cadangan
// terakhir TIDAK dicatat di sini, melainkan oleh POST /api/settings/backup setelah browser selesai
// menerima berkas (jadi unduhan yang putus di tengah jalan tidak dihitung sebagai cadangan).
//
// Kolom yang ikut ditulis satu per satu (KOLOM_MURID, KOLOM_SETORAN) — bukan select() semua kolom —
// supaya kolom baru di kemudian hari tidak otomatis ikut terbawa. Dari akun hanya username; kata
// sandi (tabel account), token sesi (tabel session), token reset (tabel verification), email, dan
// teacher_id tidak pernah dibaca oleh ekspor ini.
import { and, asc, eq } from 'drizzle-orm'
import { db } from '#/server/db'
import { sessions, students, user } from '#/server/schema'
import { getOrCreateSettings } from '#/server/settings'
import { WEEK_TIME_ZONE, jakartaDate } from '#/server/week'

export const BACKUP_FORMAT = 'ngaji-progress-cadangan'
export const BACKUP_VERSION = 1

const iso = (d: Date | null) => (d ? d.toISOString() : null)

/** Data dasar murid, termasuk status & tanggal arsip. teacherId hanya untuk pemeriksaan kepemilikan. */
const KOLOM_MURID = {
  id: students.id,
  name: students.name,
  level: students.level,
  target: students.target,
  phone: students.phone,
  notes: students.notes,
  status: students.status,
  archivedAt: students.archivedAt,
  createdAt: students.createdAt,
  updatedAt: students.updatedAt,
  teacherId: students.teacherId,
}

/** Catatan setoran lengkap: tanggal, kehadiran, materi, semua nilai, catatan bacaan, PR, breakdown aspek. */
const KOLOM_SETORAN = {
  id: sessions.id,
  studentId: sessions.studentId,
  sessionDate: sessions.sessionDate,
  materialType: sessions.materialType,
  materialDetail: sessions.materialDetail,
  readingScore: sessions.readingScore,
  memorizationScore: sessions.memorizationScore,
  tajwidMakhraj: sessions.tajwidMakhraj,
  tajwidHukum: sessions.tajwidHukum,
  tajwidScore: sessions.tajwidScore, // tajwid gabungan
  attendance: sessions.attendance,
  readingNotes: sessions.readingNotes,
  homework: sessions.homework,
  // Breakdown aspek (lihat #/lib/breakdown)
  ziyadahScore: sessions.ziyadahScore,
  ziyadahNotes: sessions.ziyadahNotes,
  murojaahScore: sessions.murojaahScore,
  murojaahNotes: sessions.murojaahNotes,
  murojaahMaterialType: sessions.murojaahMaterialType,
  murojaahMaterialDetail: sessions.murojaahMaterialDetail,
  tajwidNotes: sessions.tajwidNotes,
  tahsinScore: sessions.tahsinScore,
  tahsinNotes: sessions.tahsinNotes,
  arabicScore: sessions.arabicScore,
  arabicNotes: sessions.arabicNotes,
  examPrepScore: sessions.examPrepScore,
  examPrepNotes: sessions.examPrepNotes,
  createdAt: sessions.createdAt,
  updatedAt: sessions.updatedAt,
  teacherId: sessions.teacherId,
}

/**
 * Ambil seluruh data milik satu guru (sudah tersaring pemilik & berbentuk siap tulis ke JSON).
 * Dipakai bersama oleh exportTeacherData (GET /api/export) dan buatCadanganGuru
 * (GET /api/pengaturan/cadangan), jadi kedua berkas memakai query & filter yang sama.
 */
async function ambilDataGuru(teacherId: string) {
  const exportedAt = new Date()
  const [akun, setelan, murid, setoran] = await Promise.all([
    db.select({ username: user.username }).from(user).where(eq(user.id, teacherId)).limit(1),
    getOrCreateSettings(teacherId),
    db
      .select(KOLOM_MURID)
      .from(students)
      .where(eq(students.teacherId, teacherId))
      .orderBy(asc(students.createdAt), asc(students.id)),
    db
      .select({ ...KOLOM_SETORAN, studentTeacherId: students.teacherId })
      .from(sessions)
      .innerJoin(students, and(eq(students.id, sessions.studentId), eq(students.teacherId, teacherId)))
      .where(eq(sessions.teacherId, teacherId))
      .orderBy(asc(sessions.sessionDate), asc(sessions.createdAt), asc(sessions.id)),
  ])

  const muridMilik = murid.filter((s) => s.teacherId === teacherId)
  const muridIds = new Set(muridMilik.map((s) => s.id))
  const setoranMilik = setoran
    .filter((s) => s.teacherId === teacherId && s.studentTeacherId === teacherId && muridIds.has(s.studentId))
    .map(({ studentTeacherId: _st, ...s }) => s)

  return {
    exportedAt,
    username: akun[0]?.username ?? null,
    setelan,
    murid: muridMilik.map(({ teacherId: _t, ...s }) => ({
      ...s,
      archivedAt: iso(s.archivedAt),
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
    setoran: setoranMilik.map(({ teacherId: _t, ...s }) => ({
      ...s,
      createdAt: iso(s.createdAt),
      updatedAt: iso(s.updatedAt),
    })),
  }
}

/** Bentuk berkas GET /api/export (tombol Unduh Cadangan di Pengaturan). */
export async function exportTeacherData(teacherId: string) {
  const { exportedAt, username, setelan, murid, setoran } = await ambilDataGuru(teacherId)
  const data = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    exportedOn: jakartaDate(exportedAt),
    timeZone: WEEK_TIME_ZONE,
    note: 'Salinan data untuk disimpan sendiri oleh guru. Berkas ini tidak diunggah ke mana pun.',
    teacher: { username, displayName: setelan.displayName },
    settings: {
      displayName: setelan.displayName,
      theme: setelan.theme,
      lastBackupAt: iso(setelan.lastBackupAt), // cadangan sebelum berkas ini
    },
    counts: {
      students: murid.length,
      activeStudents: murid.filter((s) => s.status === 'active').length,
      archivedStudents: murid.filter((s) => s.status === 'archived').length,
      sessions: setoran.length,
    },
    students: murid,
    sessions: setoran,
  }

  return { data, exportedAt, filename: `cadangan-ngaji-${data.exportedOn}.json` }
}

/**
 * Bentuk berkas GET /api/pengaturan/cadangan — tepat enam kunci:
 *   versi        : nomor versi format berkas (BACKUP_VERSION)
 *   dibuat_pada  : waktu berkas dibuat (ISO 8601, UTC)
 *   guru         : { username, displayName } — tanpa email, kata sandi, atau token apa pun
 *   pengaturan   : { displayName, theme, lastBackupAt }
 *   murid        : [] seluruh murid, aktif & terarsip (status, archivedAt)
 *   setoran      : [] seluruh catatan setoran beserta semua nilainya
 * murid & setoran SELALU larik (kosong untuk guru baru), jadi berkas selalu sah.
 * Hanya membaca: pengaturan.lastBackupAt adalah nilai yang sudah tersimpan dan TIDAK diperbarui di
 * sini (penanda itu milik POST /api/settings/backup).
 */
export async function buatCadanganGuru(teacherId: string) {
  const { exportedAt, username, setelan, murid, setoran } = await ambilDataGuru(teacherId)
  const data = {
    versi: BACKUP_VERSION,
    dibuat_pada: exportedAt.toISOString(),
    guru: { username, displayName: setelan.displayName },
    pengaturan: {
      displayName: setelan.displayName,
      theme: setelan.theme,
      lastBackupAt: iso(setelan.lastBackupAt),
    },
    murid: Array.isArray(murid) ? murid : [],
    setoran: Array.isArray(setoran) ? setoran : [],
  }
  return { data, filename: `cadangan-ngaji-${jakartaDate(exportedAt)}.json` }
}
