// Tipe & server function Rekap Pertemuan (dan rekap bulanan berbasis pertemuan).
// Perhitungan ada di #/server/meetings. Semua lewat requireSession dan memfilter teacher_id
// dari sesi login.
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { MuridPilihan } from '#/lib/rekap'
import { HttpError } from '#/server/http'
import { getMeetingRecap, getMonthlyMeetingRecap } from '#/server/meetings'
import { requireSession } from '#/server/require-session'
import { listStudents } from '#/server/students'
import { getTeacherDisplayName } from '#/server/teacher'
import { jakartaDate } from '#/server/week'

export type TigaNilai = { reading: number | null; memorization: number | null; tajwid: number | null }

export interface Pertemuan extends TigaNilai {
  /** Nomor berlanjut sejak pertemuan pertama murid (1 = pertama). */
  number: number
  /** YYYY-MM-DD */
  date: string
  /** "Senin" … "Minggu" */
  day: string
  /** Jumlah setoran yang tercatat di tanggal ini (digabung jadi satu pertemuan). */
  sessions: number
  attendance: 'hadir' | 'izin' | 'alpha'
  /** Materi yang disetor (unik, urut catat). */
  materials: string[]
  /** Ada minimal satu nilai (bukan alpha). Nilai kosong = null, BUKAN nol. */
  hasScores: boolean
  /** Selisih dibanding pertemuan bernilai sebelumnya; null = tidak ada pembanding. */
  delta: TigaNilai | null
  /** Nomor pertemuan pembanding. */
  comparedTo: number | null
}

export interface RingkasanPertemuan {
  hasData: boolean
  hasScores: boolean
  /** Rata-rata dari nilai tiap pertemuan (setiap pertemuan berbobot sama). */
  averages: TigaNilai
  /** Dihitung per pertemuan, bukan per setoran. */
  counts: { meetings: number; hadir: number; izin: number; alpha: number }
}

export interface RekapPertemuan extends RingkasanPertemuan {
  student: { id: string; name: string; level: string; archived: boolean }
  /** Urut waktu (pertemuan pertama lebih dulu). */
  meetings: Pertemuan[]
}

export interface RekapPertemuanBulanan extends RingkasanPertemuan {
  student: { id: string; name: string; level: string; target: string; archived: boolean }
  month: { month: string; start: string; end: string; label: string; isCurrent: boolean }
  previousMonth: { month: string; label: string }
  nextMonth: { month: string; label: string } | null
  /** Pertemuan di bulan ini, urut waktu; nomornya tetap nomor berlanjut. */
  meetings: Pertemuan[]
}

export interface RekapPertemuanHalaman {
  students: MuridPilihan[]
  recap: RekapPertemuan | null
  notice: string | null
}

export const loadRekapPertemuan = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { murid?: unknown }
    return { murid: typeof v.murid === 'string' ? v.murid : null }
  })
  .handler(async ({ data }): Promise<RekapPertemuanHalaman> => {
    const { user } = await requireSession(getRequestHeaders())
    const active = (await listStudents(user.id, 'active')).map(({ id, name, level }) => ({ id, name, level }))
    if (active.length === 0) return { students: [], recap: null, notice: null }
    // Hanya murid AKTIF milik guru ini yang bisa dipilih; selain itu kembali ke murid pertama.
    const chosen = active.find((s) => s.id === data.murid) ?? active[0]
    const notice = data.murid && chosen.id !== data.murid ? 'Murid yang dipilih tidak ditemukan di daftar murid aktif.' : null
    return { students: active, recap: await getMeetingRecap(user.id, chosen.id), notice }
  })

const MONTH = /^\d{4}-\d{2}$/

export interface RekapBulananHalaman {
  students: MuridPilihan[]
  recap: RekapPertemuanBulanan | null
  notice: string | null
}

export const loadRekapBulananPertemuan = createServerFn({ method: 'GET' })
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
    if (active.length === 0) return { students: [], recap: null, notice: null }
    const chosen = active.find((s) => s.id === data.murid) ?? active[0]
    let notice = data.murid && chosen.id !== data.murid ? 'Murid yang dipilih tidak ditemukan di daftar murid aktif.' : null
    try {
      return { students: active, recap: await getMonthlyMeetingRecap(user.id, chosen.id, data.bulan), notice }
    } catch (err) {
      if (!(err instanceof HttpError && err.status === 400)) throw err
      notice = 'Bulan tidak valid, jadi yang ditampilkan bulan berjalan.'
      return { students: active, recap: await getMonthlyMeetingRecap(user.id, chosen.id, null), notice }
    }
  })

export interface LaporanBulananPertemuan {
  recap: RekapPertemuanBulanan
  /** Nama tampilan guru (username akun; tidak pernah email). */
  teacherName: string
  /** Tanggal laporan dibuat (YYYY-MM-DD, WIB). */
  generatedOn: string
  notice: string | null
}

/** Data laporan cetak bulanan satu murid; murid guru lain / tidak ada → notFound (404). */
export const loadLaporanBulananPertemuan = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { id?: unknown; bulan?: unknown }
    if (typeof v.id !== 'string') throw notFound()
    return { id: v.id, bulan: typeof v.bulan === 'string' && MONTH.test(v.bulan) ? v.bulan : null }
  })
  .handler(async ({ data }): Promise<LaporanBulananPertemuan> => {
    const { user } = await requireSession(getRequestHeaders())
    try {
      let notice: string | null = null
      let recap: RekapPertemuanBulanan
      try {
        recap = await getMonthlyMeetingRecap(user.id, data.id, data.bulan)
      } catch (err) {
        if (!(err instanceof HttpError && err.status === 400)) throw err
        notice = 'Bulan tidak valid, jadi yang ditampilkan bulan berjalan.'
        recap = await getMonthlyMeetingRecap(user.id, data.id, null)
      }
      return { recap, teacherName: await getTeacherDisplayName(user.id), generatedOn: jakartaDate(), notice }
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) throw notFound()
      throw err
    }
  })

/** Ringkasan nilai satu pertemuan untuk teks grafik / pembaca layar. */
export function ringkasNilaiPertemuan(p: Pertemuan, label: (k: keyof TigaNilai) => string, format: (n: number) => string): string {
  if (p.attendance === 'alpha') return 'alpha (tidak dinilai)'
  if (!p.hasScores) return p.attendance === 'izin' ? 'izin (tidak dinilai)' : 'belum dinilai'
  return (['reading', 'memorization', 'tajwid'] as const)
    .map((k) => `${label(k)} ${p[k] === null ? 'belum diisi' : format(p[k]!)}`)
    .join(', ')
}
