// Batas bulan untuk Rekap Bulanan: satu bulan kalender penuh (Asia/Jakarta) beserta daftar
// pekannya. Pekan memakai weekRange yang sama dengan Rekap Mingguan (Senin–Minggu).
// Murni (tanpa database).
import { HttpError } from '#/server/http'
import { BULAN, jakartaDate, weekLabel, weekRange } from '#/server/week'
import type { WeekRange } from '#/server/week'

export interface MonthWeek extends WeekRange {
  /** Bagian pekan yang berada di dalam bulan (hanya setoran di rentang ini yang dihitung). */
  inMonthStart: string
  inMonthEnd: string
  /** Label rentang di dalam bulan, mis. "1–6 Desember 2026". */
  inMonthLabel: string
  /** true bila pekan melintasi batas bulan (sebagian harinya di bulan lain). */
  partial: boolean
}

export interface MonthRange {
  /** "YYYY-MM" */
  month: string
  /** Tanggal pertama & terakhir bulan, YYYY-MM-DD. */
  start: string
  end: string
  /** Mis. "Januari 2025". */
  label: string
  /** Semua pekan Senin–Minggu yang menyentuh bulan ini, urut waktu. */
  weeks: MonthWeek[]
}

const MONTH_RE = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/
const DAY_MS = 86_400_000
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const isoMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

/** Label bulan berbahasa Indonesia untuk "YYYY-MM", mis. "Januari 2025". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${BULAN[m - 1]} ${y}`
}

/**
 * Ubah sebuah tanggal menjadi rentang bulan penuh + daftar pekannya.
 * - "YYYY-MM" atau "YYYY-MM-DD" → bulan kalender itu;
 * - Date → bulan kalender WIB-nya; tanpa argumen → bulan berjalan.
 * Nilai tidak valid → HttpError 400.
 */
export function monthRange(date: string | Date = new Date()): MonthRange {
  const raw = typeof date === 'string' ? date : jakartaDate(date)
  const m = MONTH_RE.exec(raw)
  const y = m ? Number(m[1]) : NaN
  const mo = m ? Number(m[2]) : NaN
  if (!m || mo < 1 || mo > 12 || y < 1900) {
    throw new HttpError(400, 'Bulan tidak valid. Gunakan format YYYY-MM.')
  }
  if (m[3]) weekRange(raw) // tanggal lengkap harus benar-benar ada (mis. 30 Februari → 400)

  const startMs = Date.UTC(y, mo - 1, 1)
  const endMs = Date.UTC(y, mo, 0)
  const start = toIso(startMs)
  const end = toIso(endMs)

  const weeks: MonthWeek[] = []
  for (let w = weekRange(start); w.start <= end; w = weekRange(toIso(isoMs(w.start) + 7 * DAY_MS))) {
    const inMonthStart = w.start < start ? start : w.start
    const inMonthEnd = w.end > end ? end : w.end
    weeks.push({
      ...w,
      inMonthStart,
      inMonthEnd,
      inMonthLabel: weekLabel(isoMs(inMonthStart), isoMs(inMonthEnd)),
      partial: inMonthStart !== w.start || inMonthEnd !== w.end,
    })
  }

  const month = start.slice(0, 7)
  return { month, start, end, label: monthLabel(month), weeks }
}

/** "YYYY-MM" yang bergeser `months` bulan (−1 = bulan sebelumnya). */
export function shiftMonth(month: string, months: number): string {
  const [y, m] = month.split('-').map(Number)
  return toIso(Date.UTC(y, m - 1 + months, 1)).slice(0, 7)
}
