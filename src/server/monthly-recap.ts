// Rekap bulanan satu murid — selalu dihitung ulang dari tabel sessions (tidak disimpan).
// Bulan & pekan dari monthRange (#/server/month) yang memakai weekRange Rekap Mingguan.
// Semua query memfilter teacher_id dari sesi login; murid guru lain / tidak ada → 404.
// Sesi alpha tidak ikut rata-rata nilai (rataRataNilai), tetapi tetap dihitung di jumlah alpha.
import { and, asc, eq, gte, lte } from 'drizzle-orm'
import type { RingkasanBulanan, TrenPekan, TrenPekanan } from '#/lib/rekap-bulanan'
import { db } from '#/server/db'
import { monthRange, shiftMonth } from '#/server/month'
import type { MonthRange } from '#/server/month'
import { rataRataNilai } from '#/server/recap'
import type { Nilai } from '#/server/recap'
import { sessions } from '#/server/schema'
import { getStudent } from '#/server/students'

const KOMPONEN = ['reading', 'memorization', 'tajwid'] as const

/** Murid (404 bila bukan milik guru) + bulan (dibatasi maksimal bulan berjalan) + setoran di bulan itu. */
async function muatBulan(teacherId: string, studentId: string, month?: string | null) {
  const student = await getStudent(teacherId, studentId)
  const current = monthRange()
  let range: MonthRange = month ? monthRange(month) : current
  if (range.month > current.month) range = current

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
        gte(sessions.sessionDate, range.start), // hanya tanggal DI DALAM bulan ini,
        lte(sessions.sessionDate, range.end), //   walau pekannya melintasi batas bulan
      ),
    )
    .orderBy(asc(sessions.sessionDate), asc(sessions.createdAt))

  const prev = shiftMonth(range.month, -1)
  const next = range.month < current.month ? shiftMonth(range.month, 1) : null
  const info = {
    student: {
      id: student.id,
      name: student.name,
      level: student.level,
      target: student.target,
      archived: student.archivedAt !== null,
    },
    month: {
      month: range.month,
      start: range.start,
      end: range.end,
      label: range.label,
      isCurrent: range.month === current.month,
    },
    previousMonth: { month: prev, label: monthRange(prev).label },
    nextMonth: next ? { month: next, label: monthRange(next).label } : null,
  }
  return { rows, range, info }
}

const adaNilai = (v: Nilai) => KOMPONEN.some((k) => v[k] !== null)

/** Ringkasan sebulan: rata-rata tiga nilai + jumlah setoran/hadir/izin/alpha. */
export async function getMonthlySummary(
  teacherId: string,
  studentId: string,
  month?: string | null,
): Promise<RingkasanBulanan> {
  const { rows, info } = await muatBulan(teacherId, studentId, month)
  const averages = rataRataNilai(rows)
  return {
    ...info,
    hasData: rows.length > 0,
    hasScores: adaNilai(averages),
    averages,
    counts: {
      sessions: rows.length,
      hadir: rows.filter((r) => r.attendance === 'hadir').length,
      izin: rows.filter((r) => r.attendance === 'izin').length,
      alpha: rows.filter((r) => r.attendance === 'alpha').length,
    },
  }
}

/**
 * Tren pekanan dalam sebulan. Pekan tanpa setoran sama sekali di bulan ini tidak dimasukkan.
 * Pekan yang punya setoran tetapi tanpa nilai → noData=true, rata-rata null (bukan 0).
 * Selisih dibanding pekan bernilai sebelumnya di daftar (pekan pertama/tanpa pembanding → null).
 */
export async function getMonthlyTrend(teacherId: string, studentId: string, month?: string | null): Promise<TrenPekanan> {
  const { rows, range, info } = await muatBulan(teacherId, studentId, month)

  const weeks: TrenPekan[] = []
  let pembanding: TrenPekan | null = null
  for (const [i, w] of range.weeks.entries()) {
    const isi = rows.filter((r) => r.sessionDate >= w.inMonthStart && r.sessionDate <= w.inMonthEnd)
    if (isi.length === 0) continue // pekan tanpa setoran di bulan ini tidak ditampilkan

    const averages = rataRataNilai(isi)
    const noData = !adaNilai(averages)
    const selisih = (k: (typeof KOMPONEN)[number]) => {
      const a = averages[k]
      const b = pembanding?.averages[k] ?? null
      return a === null || b === null ? null : Math.round((a - b) * 10) / 10
    }
    const item: TrenPekan = {
      number: i + 1,
      start: w.start,
      end: w.end,
      label: w.label,
      inMonthStart: w.inMonthStart,
      inMonthEnd: w.inMonthEnd,
      inMonthLabel: w.inMonthLabel,
      partial: w.partial,
      sessions: isi.length,
      alpha: isi.filter((r) => r.attendance === 'alpha').length,
      noData,
      averages,
      delta: noData ? null : { reading: selisih('reading'), memorization: selisih('memorization'), tajwid: selisih('tajwid') },
      comparedTo: noData || !pembanding ? null : { start: pembanding.start, label: pembanding.inMonthLabel },
    }
    weeks.push(item)
    if (!noData) pembanding = item
  }

  return { ...info, hasData: rows.length > 0, weeks }
}
