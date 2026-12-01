// Riwayat catatan setoran per murid (halaman profil) dan detail satu sesi.
// Semua lewat requireSession; murid & setoran selalu dicari dengan teacher_id dari sesi,
// jadi data guru lain → notFound (halaman "tidak ditemukan").
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { Session, Student } from '#/lib/setoran'
import { HttpError } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getSessionById, listStudentHistory } from '#/server/sessions'
import { getStudent } from '#/server/students'

export const RIWAYAT_PAGE = 20

export interface RiwayatPage {
  sessions: Session[]
  hasMore: boolean
  nextOffset: number | null
}

function rethrow404(err: unknown): never {
  if (err instanceof HttpError && err.status === 404) throw notFound()
  throw err
}

/** Halaman pertama riwayat (terbaru → terlama) untuk profil murid. */
export const loadRiwayatMurid = createServerFn({ method: 'GET' })
  .validator((id: unknown) => {
    if (typeof id !== 'string') throw notFound()
    return id
  })
  .handler(async ({ data: id }): Promise<RiwayatPage> => {
    const { user } = await requireSession(getRequestHeaders())
    try {
      const { sessions, hasMore, nextOffset } = await listStudentHistory(user.id, id, {
        from: null,
        to: null,
        limit: RIWAYAT_PAGE,
        offset: 0,
      })
      return { sessions, hasMore, nextOffset }
    } catch (err) {
      rethrow404(err)
    }
  })

/** Detail satu sesi: setoran harus milik guru ini DAN milik murid di URL. */
export const loadDetailSesi = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const v = d as { studentId?: unknown; sessionId?: unknown } | null
    if (typeof v?.studentId !== 'string' || typeof v.sessionId !== 'string') throw notFound()
    return { studentId: v.studentId, sessionId: v.sessionId }
  })
  .handler(async ({ data }): Promise<{ student: Student; session: Session }> => {
    const { user } = await requireSession(getRequestHeaders())
    try {
      const [student, session] = await Promise.all([
        getStudent(user.id, data.studentId),
        getSessionById(user.id, data.sessionId, data.studentId),
      ])
      return { student, session }
    } catch (err) {
      rethrow404(err)
    }
  })

/** Muat halaman riwayat berikutnya lewat GET /api/students/:id/sessions (juga dijaga sesi). */
export async function muatRiwayatBerikutnya(studentId: string, offset: number): Promise<RiwayatPage> {
  const res = await fetch(
    `/api/students/${encodeURIComponent(studentId)}/sessions?limit=${RIWAYAT_PAGE}&offset=${offset}`,
  )
  if (!res.ok) throw new Error('Gagal memuat riwayat. Coba lagi.')
  const data = (await res.json()) as RiwayatPage
  return { sessions: data.sessions, hasMore: data.hasMore, nextOffset: data.nextOffset }
}

/** Tanggal sesi (YYYY-MM-DD) → "Senin, 30 November 2026". */
export function formatTanggalSesi(iso: string, weekday: 'long' | 'short' = 'long') {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
    weekday,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export const KEHADIRAN_LABEL = { hadir: 'Hadir', izin: 'Izin', alpha: 'Alpha' } as const
