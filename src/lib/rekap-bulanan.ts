// Tipe & server function fitur Rekap Bulanan. Perhitungan ada di #/server/monthly-recap
// (getMonthlySummary, getMonthlyTrend), batas bulan di #/server/month (monthRange).
// Semua lewat requireSession dan memfilter teacher_id dari sesi login.
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { MuridPilihan } from '#/lib/rekap'
import { HttpError } from '#/server/http'
import { getMonthlySummary, getMonthlyTrend } from '#/server/monthly-recap'
import { requireSession } from '#/server/require-session'
import { listStudents } from '#/server/students'
import { getTeacherDisplayName } from '#/server/teacher'
import { jakartaDate } from '#/server/week'

type TigaNilai = { reading: number | null; memorization: number | null; tajwid: number | null }

interface InfoBulan {
  student: { id: string; name: string; level: string; target: string; archived: boolean }
  month: { month: string; start: string; end: string; label: string; isCurrent: boolean }
  previousMonth: { month: string; label: string }
  /** null bila sudah bulan berjalan (tidak boleh melewatinya). */
  nextMonth: { month: string; label: string } | null
}

export interface RingkasanBulanan extends InfoBulan {
  /** false → tidak ada setoran sama sekali di bulan ini (rata-rata null, bukan 0). */
  hasData: boolean
  hasScores: boolean
  /** Rata-rata hanya dari sesi bukan-alpha yang punya nilai; null bila tidak ada. */
  averages: TigaNilai
  counts: { sessions: number; hadir: number; izin: number; alpha: number }
}

export interface TrenPekan {
  /** Urutan pekan di bulan ini (1 = pekan yang memuat tanggal 1), tetap walau ada pekan yang dilewati. */
  number: number
  /** Pekan penuh Senin–Minggu. */
  start: string
  end: string
  label: string
  /** Bagian pekan di dalam bulan — hanya setoran di rentang ini yang dihitung. */
  inMonthStart: string
  inMonthEnd: string
  inMonthLabel: string
  partial: boolean
  /** Jumlah setoran pekan ini (di dalam bulan), semua kehadiran. */
  sessions: number
  alpha: number
  /** true → pekan ini tidak punya setoran bernilai; rata-rata & selisih null (bukan 0). */
  noData: boolean
  averages: TigaNilai
  /** Rata-rata pekan ini dikurangi pekan bernilai sebelumnya; null = tidak ada pembanding. */
  delta: TigaNilai | null
  comparedTo: { start: string; label: string } | null
}

export interface TrenPekanan extends InfoBulan {
  hasData: boolean
  /** Hanya pekan yang punya setoran di bulan ini, urut waktu. */
  weeks: TrenPekan[]
}

export interface RekapBulananHalaman {
  /** Murid aktif (archived_at kosong) milik guru, urut nama. */
  students: MuridPilihan[]
  summary: RingkasanBulanan | null
  trend: TrenPekanan | null
  notice: string | null
}

const MONTH = /^\d{4}-\d{2}$/

export const loadRekapBulanan = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { murid?: unknown; bulan?: unknown }
    return {
      murid: typeof v.murid === 'string' ? v.murid : null,
      bulan: typeof v.bulan === 'string' && MONTH.test(v.bulan) ? v.bulan : null,
    }
  })
  .handler(async ({ data }): Promise<RekapBulananHalaman> => {
    const { user } = await requireSession(getRequestHeaders())
    const active = (await listStudents(user.id, 'active')).map(({ id, name, level }) => ({ id, name, level }))
    if (active.length === 0) return { students: [], summary: null, trend: null, notice: null }

    // Hanya murid AKTIF milik guru ini yang bisa dipilih; selain itu kembali ke murid pertama.
    const chosen = active.find((s) => s.id === data.murid) ?? active[0]
    let notice = data.murid && chosen.id !== data.murid ? 'Murid yang dipilih tidak ditemukan di daftar murid aktif.' : null
    let bulan = data.bulan
    try {
      const [summary, trend] = await Promise.all([
        getMonthlySummary(user.id, chosen.id, bulan),
        getMonthlyTrend(user.id, chosen.id, bulan),
      ])
      return { students: active, summary, trend, notice }
    } catch (err) {
      if (!(err instanceof HttpError && err.status === 400)) throw err
      notice = 'Bulan tidak valid, jadi yang ditampilkan bulan berjalan.'
      bulan = null
    }
    const [summary, trend] = await Promise.all([
      getMonthlySummary(user.id, chosen.id, bulan),
      getMonthlyTrend(user.id, chosen.id, bulan),
    ])
    return { students: active, summary, trend, notice }
  })

/** Selisih bertanda gaya Indonesia: +3,5 · −2 · 0. */
export function formatSelisihNilai(n: number): string {
  const abs = Math.abs(n).toLocaleString('id-ID', { maximumFractionDigits: 1 })
  return n > 0 ? `+${abs}` : n < 0 ? `−${abs}` : '0'
}

export interface LaporanBulanan {
  summary: RingkasanBulanan
  trend: TrenPekanan
  /** Nama tampilan guru dari getTeacherDisplayName (username akun; tidak pernah email). */
  teacherName: string
  /** Tanggal laporan dibuat (YYYY-MM-DD, WIB). */
  generatedOn: string
  notice: string | null
}

/**
 * Data pratinjau laporan bulanan satu murid. Memakai ulang getMonthlySummary & getMonthlyTrend
 * (fungsi yang sama di balik endpoint monthly-summary & monthly-trend). Murid dicari dengan
 * teacher_id dari sesi login: murid guru lain / tidak ada → notFound (HTTP 404).
 */
export const loadLaporanBulanan = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { id?: unknown; bulan?: unknown }
    if (typeof v.id !== 'string') throw notFound()
    return { id: v.id, bulan: typeof v.bulan === 'string' && MONTH.test(v.bulan) ? v.bulan : null }
  })
  .handler(async ({ data }): Promise<LaporanBulanan> => {
    const { user } = await requireSession(getRequestHeaders())
    const muat = (bulan: string | null) =>
      Promise.all([getMonthlySummary(user.id, data.id, bulan), getMonthlyTrend(user.id, data.id, bulan)])
    try {
      let notice: string | null = null
      let hasil: Awaited<ReturnType<typeof muat>>
      try {
        hasil = await muat(data.bulan)
      } catch (err) {
        if (!(err instanceof HttpError && err.status === 400)) throw err
        notice = 'Bulan tidak valid, jadi yang ditampilkan bulan berjalan.'
        hasil = await muat(null)
      }
      const [summary, trend] = hasil
      return { summary, trend, teacherName: await getTeacherDisplayName(user.id), generatedOn: jakartaDate(), notice }
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) throw notFound()
      throw err
    }
  })
