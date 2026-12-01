// Tipe & akses data fitur Progres Murid. Aturan status ada di #/server/progress
// (computeProgress); halaman memuat data lewat server function yang dijaga requireSession,
// dan semua query memfilter teacher_id dari sesi login.
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { Attendance, MaterialType, Student } from '#/lib/setoran'
import { HttpError } from '#/server/http'
import { getStudentProgress, listProgress } from '#/server/progress'
import { requireSession } from '#/server/require-session'

export const PROGRESS_STATUSES = ['maju', 'stabil', 'perlu_perhatian', 'belum_ada_data'] as const
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number]
export type ProgressSort = 'name_asc' | 'name_desc'

/** Satu sesi sebagai masukan aturan status. */
export interface ScoredSession {
  id: string
  sessionDate: string // YYYY-MM-DD
  attendance: Attendance
  reading: number | null
  memorization: number | null
  tajwid: number | null
  createdAt: string // ISO
}

export interface ProgressInfo {
  status: ProgressStatus
  /** Nilai sesi terakhir yang bernilai (rata-rata bacaan/hafalan/tajwid yang terisi). */
  lastScore: number | null
  lastSessionDate: string | null
  /** Nilai sesi terakhir − sesi sebelumnya; null bila belum ada 2 sesi bernilai. */
  delta: number | null
  /** Maksimal 3 nilai sesi terakhir, terbaru dulu. */
  recentScores: number[]
  /** Alasan singkat dalam bahasa sehari-hari. */
  reason: string
}

export interface StudentProgress {
  id: string
  name: string
  level: string
  progress: ProgressInfo
}

export interface ProgressSession extends ScoredSession {
  materialType: MaterialType | null
  materialDetail: string | null
  /** Nilai sesi (rata-rata nilai yang terisi), null bila tanpa nilai. */
  score: number | null
}

export interface StudentProgressDetail {
  student: Student
  progress: ProgressInfo
  sessions: ProgressSession[]
}

export const STATUS_LABEL: Record<ProgressStatus, string> = {
  maju: 'Maju',
  stabil: 'Stabil',
  perlu_perhatian: 'Perlu perhatian',
  belum_ada_data: 'Belum ada data',
}

export function formatSelisih(delta: number | null): string {
  if (delta === null) return '—'
  return delta > 0 ? `+${delta}` : String(delta)
}

// ---------------------------------------------------------------------------
// Server function (loader halaman)
// ---------------------------------------------------------------------------
export interface ProgresHalaman {
  /** Murid aktif sesuai urutan & penyaring. */
  students: StudentProgress[]
  /** Semua murid aktif berstatus perlu_perhatian (untuk bagian sorotan), urut nama. */
  highlights: StudentProgress[]
  /** Jumlah murid aktif guru ini (0 → ajakan menambah murid). */
  totalActive: number
}

export const loadProgres = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = (d ?? {}) as { sort?: unknown; onlyAttention?: unknown }
    return { sort: v.sort === 'name_desc' ? 'name_desc' : 'name_asc', onlyAttention: v.onlyAttention === true } as {
      sort: ProgressSort
      onlyAttention: boolean
    }
  })
  .handler(async ({ data }): Promise<ProgresHalaman> => {
    const { user } = await requireSession(getRequestHeaders())
    const all = await listProgress(user.id, { sort: data.sort })
    const highlights = all
      .filter((s) => s.progress.status === 'perlu_perhatian')
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    return {
      students: data.onlyAttention ? all.filter((s) => s.progress.status === 'perlu_perhatian') : all,
      highlights,
      totalActive: all.length,
    }
  })

export const loadProgresMurid = createServerFn({ method: 'GET' })
  .validator((id: unknown) => {
    if (typeof id !== 'string') throw notFound()
    return id
  })
  .handler(async ({ data: id }): Promise<StudentProgressDetail> => {
    const { user } = await requireSession(getRequestHeaders())
    try {
      return await getStudentProgress(user.id, id)
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) throw notFound()
      throw err
    }
  })
