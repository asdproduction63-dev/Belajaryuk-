// Hitungan pekan untuk semua rekap: pekan = Senin s.d. Minggu, zona waktu Asia/Jakarta (WIB).
// Murni (tanpa database), jadi aman dipakai di endpoint maupun server function.
import { HttpError } from '#/server/http'

export const WEEK_TIME_ZONE = 'Asia/Jakarta'

export const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
export const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const

const DAY_MS = 86_400_000
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export interface WeekRange {
  /** Senin, YYYY-MM-DD. */
  start: string
  /** Minggu, YYYY-MM-DD. */
  end: string
  /** Mis. "6–12 Januari 2025", "27 Januari – 2 Februari 2025", "30 Desember 2024 – 5 Januari 2025". */
  label: string
  /** Tujuh tanggal Senin → Minggu (YYYY-MM-DD). */
  days: string[]
}

/** Tanggal kalender (YYYY-MM-DD) di Asia/Jakarta untuk sebuah waktu. */
export function jakartaDate(at: Date = new Date()): string {
  // en-CA memformat sebagai YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: WEEK_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}

/** "YYYY-MM-DD" yang benar-benar ada di kalender → milidetik UTC tengah malam; selain itu null. */
function parseIsoDate(value: string): number | null {
  const m = ISO_DATE.exec(value)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const ms = Date.UTC(y, mo - 1, d)
  const back = new Date(ms)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return ms
}

const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Label rentang tanggal berbahasa Indonesia; bulan/tahun hanya diulang bila berbeda (dipakai juga rekap bulanan). */
export function weekLabel(startMs: number, endMs: number): string {
  const a = new Date(startMs)
  const b = new Date(endMs)
  const [da, ma, ya] = [a.getUTCDate(), a.getUTCMonth(), a.getUTCFullYear()]
  const [db, mb, yb] = [b.getUTCDate(), b.getUTCMonth(), b.getUTCFullYear()]
  if (ya !== yb) return `${da} ${BULAN[ma]} ${ya} – ${db} ${BULAN[mb]} ${yb}`
  if (ma !== mb) return `${da} ${BULAN[ma]} – ${db} ${BULAN[mb]} ${yb}`
  if (da === db) return `${db} ${BULAN[mb]} ${yb}` // rentang satu hari (potongan pekan di batas bulan)
  return `${da}–${db} ${BULAN[mb]} ${yb}`
}

/**
 * Ubah sebuah tanggal menjadi rentang pekan Senin–Minggu (Asia/Jakarta).
 * - string "YYYY-MM-DD" → dibaca sebagai tanggal kalender WIB;
 * - Date → dikonversi dulu ke tanggal kalender WIB (mis. Minggu 23.30 UTC = Senin WIB);
 * - tanpa argumen → pekan berjalan.
 * Tanggal tidak valid → HttpError 400.
 */
export function weekRange(date: string | Date = new Date()): WeekRange {
  const iso = typeof date === 'string' ? date : jakartaDate(date)
  const ms = parseIsoDate(iso)
  if (ms === null) throw new HttpError(400, 'Tanggal tidak valid. Gunakan format YYYY-MM-DD.')
  const offset = (new Date(ms).getUTCDay() + 6) % 7 // Senin = 0 … Minggu = 6
  const startMs = ms - offset * DAY_MS
  const endMs = startMs + 6 * DAY_MS
  return {
    start: toIso(startMs),
    end: toIso(endMs),
    label: weekLabel(startMs, endMs),
    days: Array.from({ length: 7 }, (_, i) => toIso(startMs + i * DAY_MS)),
  }
}

/** Pekan yang bergeser `weeks` pekan dari pekan berisi `date` (−1 = pekan sebelumnya). */
export function shiftWeek(date: string, weeks: number): WeekRange {
  const ms = parseIsoDate(weekRange(date).start)! + weeks * 7 * DAY_MS
  return weekRange(toIso(ms))
}
