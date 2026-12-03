// Rekap per pertemuan — selalu dihitung ulang dari tabel sessions (tidak disimpan).
//
// Aturan pertemuan:
// - Satu murid, satu TANGGAL = satu pertemuan. Beberapa setoran di tanggal yang sama digabung:
//   nilainya dirata-rata (sesi alpha tidak ikut rata-rata, sama seperti rekap lain).
// - Nomor pertemuan berlanjut terus sejak setoran pertama murid (tidak diulang tiap bulan).
// - Kehadiran gabungan: hadir bila ada setoran hadir; selain itu izin bila ada izin; selain itu alpha.
// - Selisih nilai dibanding pertemuan BERNILAI sebelumnya (boleh dari bulan sebelumnya).
// Semua query memfilter teacher_id dari sesi login; murid guru lain / tidak ada → 404 (getStudent).
import { and, asc, eq } from 'drizzle-orm'
import type { Pertemuan, RingkasanPertemuan, TigaNilai } from '#/lib/pertemuan'
import { db } from '#/server/db'
import { monthRange, shiftMonth } from '#/server/month'
import { rataRataNilai } from '#/server/recap'
import { sessions } from '#/server/schema'
import { getStudent } from '#/server/students'
import { NAMA_HARI } from '#/server/week'

const KOMPONEN = ['reading', 'memorization', 'tajwid'] as const

/** Nama hari (Senin … Minggu) dari tanggal kalender YYYY-MM-DD. */
export function namaHari(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`).getUTCDay() // Minggu = 0
  return NAMA_HARI[(d + 6) % 7]
}

const bulat1 = (n: number) => Math.round(n * 10) / 10

function rataRata(values: (number | null)[]): number | null {
  const ada = values.filter((v): v is number => v !== null)
  return ada.length === 0 ? null : bulat1(ada.reduce((a, b) => a + b, 0) / ada.length)
}

const adaNilai = (v: TigaNilai) => KOMPONEN.some((k) => v[k] !== null)

/** Semua pertemuan satu murid (urut waktu, nomor 1 = pertemuan pertama). */
export async function listMeetings(teacherId: string, studentId: string): Promise<Pertemuan[]> {
  const rows = await db
    .select({
      sessionDate: sessions.sessionDate,
      attendance: sessions.attendance,
      reading: sessions.readingScore,
      memorization: sessions.memorizationScore,
      tajwid: sessions.tajwidScore,
      materialDetail: sessions.materialDetail,
    })
    .from(sessions)
    .where(and(eq(sessions.teacherId, teacherId), eq(sessions.studentId, studentId)))
    .orderBy(asc(sessions.sessionDate), asc(sessions.createdAt))

  const perTanggal = new Map<string, typeof rows>()
  for (const r of rows) {
    const isi = perTanggal.get(r.sessionDate)
    if (isi) isi.push(r)
    else perTanggal.set(r.sessionDate, [r])
  }

  const hasil: Pertemuan[] = []
  let pembanding: Pertemuan | null = null
  for (const [date, isi] of perTanggal) {
    const nilai = rataRataNilai(isi)
    const attendance = isi.some((r) => r.attendance === 'hadir')
      ? 'hadir'
      : isi.some((r) => r.attendance === 'izin')
        ? 'izin'
        : 'alpha'
    const punyaNilai = adaNilai(nilai)
    const selisih = (k: (typeof KOMPONEN)[number]) => {
      const a = nilai[k]
      const b = pembanding?.[k] ?? null
      return a === null || b === null ? null : bulat1(a - b)
    }
    const item: Pertemuan = {
      number: hasil.length + 1,
      date,
      day: namaHari(date),
      sessions: isi.length,
      attendance,
      materials: [...new Set(isi.map((r) => r.materialDetail).filter((m): m is string => !!m))],
      ...nilai,
      hasScores: punyaNilai,
      delta:
        punyaNilai && pembanding
          ? { reading: selisih('reading'), memorization: selisih('memorization'), tajwid: selisih('tajwid') }
          : null,
      comparedTo: punyaNilai && pembanding ? pembanding.number : null,
    }
    hasil.push(item)
    if (punyaNilai) pembanding = item
  }
  return hasil
}

/** Ringkasan dari sekumpulan pertemuan: rata-rata per pertemuan (bobot sama) + jumlah kehadiran. */
export function ringkasPertemuan(meetings: Pertemuan[]): RingkasanPertemuan {
  const averages = {
    reading: rataRata(meetings.map((m) => m.reading)),
    memorization: rataRata(meetings.map((m) => m.memorization)),
    tajwid: rataRata(meetings.map((m) => m.tajwid)),
  }
  return {
    hasData: meetings.length > 0,
    hasScores: adaNilai(averages),
    averages,
    counts: {
      meetings: meetings.length,
      hadir: meetings.filter((m) => m.attendance === 'hadir').length,
      izin: meetings.filter((m) => m.attendance === 'izin').length,
      alpha: meetings.filter((m) => m.attendance === 'alpha').length,
    },
  }
}

/** Rekap semua pertemuan satu murid (halaman Rekap Pertemuan). */
export async function getMeetingRecap(teacherId: string, studentId: string) {
  const student = await getStudent(teacherId, studentId) // 404 bila bukan milik guru ini
  const meetings = await listMeetings(teacherId, student.id)
  return {
    student: { id: student.id, name: student.name, level: student.level, archived: student.archivedAt !== null },
    ...ringkasPertemuan(meetings),
    meetings,
  }
}

/**
 * Rekap bulanan berbasis pertemuan: pertemuan yang tanggalnya di dalam bulan itu (nomornya tetap
 * nomor berlanjut sejak pertemuan pertama). Bulan setelah bulan berjalan dibatasi ke bulan berjalan;
 * bulan tidak valid → HttpError 400 (dari monthRange).
 */
export async function getMonthlyMeetingRecap(teacherId: string, studentId: string, month?: string | null) {
  const student = await getStudent(teacherId, studentId)
  const current = monthRange()
  let range = month ? monthRange(month) : current
  if (range.month > current.month) range = current

  const all = await listMeetings(teacherId, student.id)
  const meetings = all.filter((m) => m.date >= range.start && m.date <= range.end)
  const prev = shiftMonth(range.month, -1)
  const next = range.month < current.month ? shiftMonth(range.month, 1) : null

  return {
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
    ...ringkasPertemuan(meetings),
    meetings,
  }
}
