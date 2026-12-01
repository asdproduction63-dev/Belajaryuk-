// Rekap mingguan satu murid — selalu dihitung ulang dari tabel sessions (tidak disimpan).
// Pekan memakai weekRange (Senin–Minggu, Asia/Jakarta). Semua query memfilter teacher_id dari
// sesi login; murid guru lain / tidak ada → 404 (lewat getStudent).
import { and, asc, eq, gte, lte } from 'drizzle-orm'
import type { RekapHarian, RekapMingguan } from '#/lib/rekap'
import { db } from '#/server/db'
import { sessions } from '#/server/schema'
import { getStudent } from '#/server/students'
import { NAMA_HARI, shiftWeek, weekRange } from '#/server/week'

export type Nilai = { reading: number | null; memorization: number | null; tajwid: number | null }
const KOMPONEN = ['reading', 'memorization', 'tajwid'] as const

/** Rata-rata nilai yang terisi (null diabaikan), 1 angka di belakang koma; tidak ada nilai → null. */
function rataRata(values: (number | null)[]): number | null {
  const ada = values.filter((v): v is number => v !== null)
  if (ada.length === 0) return null
  return Math.round((ada.reduce((a, b) => a + b, 0) / ada.length) * 10) / 10
}

/** Rata-rata per komponen dari sesi yang BUKAN alpha (sesi alpha tidak ikut rata-rata nilai). */
export function rataRataNilai(rows: (Nilai & { attendance: string })[]): Nilai {
  const dinilai = rows.filter((r) => r.attendance !== 'alpha')
  return {
    reading: rataRata(dinilai.map((r) => r.reading)),
    memorization: rataRata(dinilai.map((r) => r.memorization)),
    tajwid: rataRata(dinilai.map((r) => r.tajwid)),
  }
}

/**
 * Rekap pekan yang berisi `date` (YYYY-MM-DD; kosong = pekan berjalan). Pekan setelah pekan
 * berjalan dibatasi ke pekan berjalan. Tanggal tidak valid → 400.
 */
export async function getWeeklyRecap(teacherId: string, studentId: string, date?: string | null): Promise<RekapMingguan> {
  const student = await getStudent(teacherId, studentId) // 404 bila bukan milik guru ini
  const current = weekRange()
  let week = date ? weekRange(date) : current
  if (week.start > current.start) week = current

  const rows = await db
    .select({
      sessionDate: sessions.sessionDate,
      attendance: sessions.attendance,
      reading: sessions.readingScore,
      memorization: sessions.memorizationScore,
      tajwid: sessions.tajwidScore,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.teacherId, teacherId),
        eq(sessions.studentId, student.id),
        gte(sessions.sessionDate, week.start),
        lte(sessions.sessionDate, week.end),
      ),
    )
    .orderBy(asc(sessions.sessionDate), asc(sessions.createdAt))

  const counts = {
    sessions: rows.length,
    hadir: rows.filter((r) => r.attendance === 'hadir').length,
    izin: rows.filter((r) => r.attendance === 'izin').length,
    alpha: rows.filter((r) => r.attendance === 'alpha').length,
  }

  // Nilai harian: rata-rata sesi bukan-alpha pada tanggal itu; hari tanpa nilai → null (bukan 0).
  const daily: RekapHarian[] = week.days.map((day, i) => {
    const hari = rows.filter((r) => r.sessionDate === day)
    return {
      date: day,
      day: NAMA_HARI[i],
      sessions: hari.length,
      alpha: hari.filter((r) => r.attendance === 'alpha').length,
      ...rataRataNilai(hari),
    }
  })

  const hasData = rows.length > 0
  const averages = rataRataNilai(rows)
  const previous = shiftWeek(week.start, -1)
  const next = week.start < current.start ? shiftWeek(week.start, 1) : null

  return {
    student: { id: student.id, name: student.name, level: student.level, archived: student.archivedAt !== null },
    week: { start: week.start, end: week.end, label: week.label, isCurrent: week.start === current.start },
    previousWeek: { date: previous.start, label: previous.label },
    nextWeek: next && { date: next.start, label: next.label },
    hasData,
    hasScores: KOMPONEN.some((k) => averages[k] !== null),
    averages,
    counts,
    daily,
  }
}
