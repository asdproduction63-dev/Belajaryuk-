// Tipe & akses data untuk Catat Setoran Harian.
//
// TIDAK ADA data contoh/tiruan di sini. Semua data berasal dari Neon lewat Drizzle dan
// selalu tersaring guru yang sedang login:
// - Muat halaman: server function `loadSetoranHarian` → requireSession → #/server/students
//   & #/server/sessions dengan session.user.id.
// - Simpan / urungkan: memanggil API /api/sessions (juga dijaga requireSession).
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { requireSession } from '#/server/require-session'
import { listStudents } from '#/server/students'
import { isValidDate, listSessionsByDate } from '#/server/sessions'
import type { BreakdownFields } from '#/lib/breakdown'

export type MaterialType = 'surah' | 'jilid' | 'halaman'
export type Attendance = 'hadir' | 'izin' | 'alpha'

export interface Student {
  id: string
  name: string
  // Kolom opsional dikirim sebagai string kosong bila belum diisi.
  level: string
  target: string
  phone: string
  notes: string
  status: 'active' | 'archived'
  archivedAt: string | null // ISO
  createdAt: string // ISO
}

// Breakdown aspek (Ziyadah, Murojaah, Tajwid, Tahsin, Bahasa Arab, Persiapan Ulangan) — lihat #/lib/breakdown.
export interface SessionInput extends BreakdownFields {
  studentId: string
  sessionDate: string // YYYY-MM-DD
  // Wajib bila attendance = 'hadir' (kecuali setoran berisi aspek breakdown, lihat hasBreakdownContent);
  // boleh null untuk 'izin' / 'alpha'.
  materialType: MaterialType | null
  materialDetail: string | null
  // Materi yang diulang pada aspek Murojaah (opsional): keduanya terisi atau keduanya null.
  murojaahMaterialType: MaterialType | null
  murojaahMaterialDetail: string | null
  readingScore: number | null
  memorizationScore: number | null
  attendance: Attendance
  // Catatan Bacaan & Tajwid — semuanya opsional (null = tidak diisi).
  readingNotes: string | null
  tajwidMakhraj: number | null
  tajwidHukum: number | null
  homework: string | null
}

export interface Session extends SessionInput {
  id: string
  /** Gabungan makhraj & hukum, dihitung server (lihat combineTajwid). */
  tajwidScore: number | null
  createdAt: string
}

export type SessionField = keyof SessionInput
export type SessionFieldErrors = Partial<Record<SessionField, string>>

/** Gagal simpan dari API; `fields` berisi pesan per kolom bila server menolak isian (422). */
export class SessionApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: SessionFieldErrors = {},
  ) {
    super(message)
  }
}

export function todayISO(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

/** Data halaman Catat Setoran: murid aktif + setoran pada `date`, milik guru yang login. */
export const loadSetoranHarian = createServerFn({ method: 'GET' })
  .validator((date: unknown) => {
    if (!isValidDate(date)) throw new Error('Tanggal harus berformat YYYY-MM-DD.')
    return date
  })
  .handler(async ({ data: date }): Promise<{ students: Student[]; sessions: Session[] }> => {
    const { user } = await requireSession(getRequestHeaders())
    const [students, sessions] = await Promise.all([
      listStudents(user.id, 'active'),
      listSessionsByDate(user.id, date),
    ])
    return { students, sessions }
  })

async function apiError(res: Response): Promise<SessionApiError> {
  const body = (await res.json().catch(() => null)) as { error?: string; fields?: SessionFieldErrors } | null
  return new SessionApiError(body?.error ?? `Permintaan gagal (${res.status}).`, res.status, body?.fields ?? {})
}

/** POST /api/sessions — guru pemilik diambil server dari sesi, bukan dari body. */
export async function createSession(input: SessionInput): Promise<Session> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!res.ok) throw await apiError(res)
  return ((await res.json()) as { session: Session }).session
}

/**
 * GET /api/sessions/:id — satu setoran lengkap (dipakai panel detail sesi di halaman progres).
 * Server mencari dengan id sesi + teacher_id dari sesi login; milik guru lain → 404.
 */
export async function getSession(id: string, signal?: AbortSignal): Promise<Session> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, { signal, cache: 'no-store' })
  if (!res.ok) throw await apiError(res)
  return ((await res.json()) as { session: Session }).session
}

/** DELETE /api/sessions/:id — dipakai untuk "Urungkan" tepat setelah menyimpan. */
export async function deleteSession(id: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok) throw await apiError(res)
}
