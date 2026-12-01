// Tipe & server function fitur Rekap Mingguan. Perhitungan ada di #/server/recap
// (getWeeklyRecap), pekan di #/server/week (weekRange). Semua lewat requireSession dan
// memfilter teacher_id dari sesi login.
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { HttpError } from '#/server/http'
import { getWeeklyRecap } from '#/server/recap'
import { requireSession } from '#/server/require-session'
import { listStudents } from '#/server/students'

export interface RekapHarian {
  date: string // YYYY-MM-DD
  day: string // "Senin" … "Minggu"
  /** Jumlah catatan setoran hari itu (semua kehadiran). */
  sessions: number
  alpha: number
  /** Rata-rata sesi bukan-alpha hari itu; null = tidak ada nilai (BUKAN nol). */
  reading: number | null
  memorization: number | null
  tajwid: number | null
}

export interface RekapMingguan {
  student: { id: string; name: string; level: string; archived: boolean }
  week: { start: string; end: string; label: string; isCurrent: boolean }
  previousWeek: { date: string; label: string }
  /** null bila pekan ini adalah pekan berjalan (tidak boleh melewatinya). */
  nextWeek: { date: string; label: string } | null
  /** false → tidak ada setoran sama sekali pada pekan ini (nilai rata-rata null, bukan 0). */
  hasData: boolean
  /** Ada minimal satu nilai dari sesi bukan-alpha. */
  hasScores: boolean
  /** Rata-rata hanya dari sesi bukan-alpha yang punya nilai; null bila tidak ada. */
  averages: { reading: number | null; memorization: number | null; tajwid: number | null }
  counts: { sessions: number; hadir: number; izin: number; alpha: number }
  daily: RekapHarian[]
}

export interface MuridPilihan {
  id: string
  name: string
  level: string
}

export interface RekapHalaman {
  /** Murid aktif (archived_at kosong) milik guru, urut nama. */
  students: MuridPilihan[]
  recap: RekapMingguan | null
  /** Pilihan di URL tidak dipakai (murid bukan milik/terarsip, atau tanggal tidak valid). */
  notice: string | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const loadRekapMingguan = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { murid?: unknown; pekan?: unknown }
    return {
      murid: typeof v.murid === 'string' ? v.murid : null,
      pekan: typeof v.pekan === 'string' && ISO_DATE.test(v.pekan) ? v.pekan : null,
    }
  })
  .handler(async ({ data }): Promise<RekapHalaman> => {
    const { user } = await requireSession(getRequestHeaders())
    const active = (await listStudents(user.id, 'active')).map(({ id, name, level }) => ({ id, name, level }))
    if (active.length === 0) return { students: [], recap: null, notice: null }

    // Hanya murid AKTIF milik guru ini yang bisa dipilih; selain itu kembali ke murid pertama.
    const chosen = active.find((s) => s.id === data.murid) ?? active[0]
    let notice = data.murid && chosen.id !== data.murid ? 'Murid yang dipilih tidak ditemukan di daftar murid aktif.' : null
    let recap: RekapMingguan
    try {
      recap = await getWeeklyRecap(user.id, chosen.id, data.pekan)
    } catch (err) {
      if (!(err instanceof HttpError && err.status === 400)) throw err
      notice = 'Tanggal pekan tidak valid, jadi yang ditampilkan pekan berjalan.'
      recap = await getWeeklyRecap(user.id, chosen.id, null)
    }
    return { students: active, recap, notice }
  })

/** Angka rata-rata gaya Indonesia: 78,5 · 80. */
export function formatRataRata(n: number): string {
  return n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
}
