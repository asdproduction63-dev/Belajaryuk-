// Akses data halaman Data Murid. Semua data dari Neon, tersaring guru yang login:
// - Muat halaman: server function → requireSession → #/server/students dengan session.user.id.
// - Tambah / ubah / arsip / kembalikan: API /api/students… (juga dijaga requireSession;
//   pemilik selalu diambil server dari sesi, tidak pernah dikirim dari sini).
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { StudentFieldErrors } from '#/lib/murid-validation'
import type { Student } from '#/lib/setoran'
import { HttpError } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getStudent, listStudents } from '#/server/students'

// ---------------------------------------------------------------------------
// Loader (server function)
// ---------------------------------------------------------------------------

/** Murid aktif (archivedAt kosong) milik guru yang sedang login, urut nama. */
export const loadDaftarMurid = createServerFn({ method: 'GET' }).handler(async (): Promise<Student[]> => {
  const { user } = await requireSession(getRequestHeaders())
  return listStudents(user.id, 'active')
})

/** Murid terarsip (archivedAt terisi) milik guru yang sedang login. */
export const loadArsipMurid = createServerFn({ method: 'GET' }).handler(async (): Promise<Student[]> => {
  const { user } = await requireSession(getRequestHeaders())
  return listStudents(user.id, 'archived')
})

/** Satu murid milik guru yang login (aktif maupun terarsip). Milik guru lain → not found. */
export const loadMurid = createServerFn({ method: 'GET' })
  .validator((id: unknown) => {
    if (typeof id !== 'string') throw notFound()
    return id
  })
  .handler(async ({ data: id }): Promise<Student> => {
    const { user } = await requireSession(getRequestHeaders())
    try {
      return await getStudent(user.id, id)
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) throw notFound()
      throw err
    }
  })

// ---------------------------------------------------------------------------
// Aksi dari browser
// ---------------------------------------------------------------------------
export interface StudentForm {
  name: string
  level: string
  target: string
  phone: string
  notes: string
}

export type MuridResult =
  | { ok: true; student: Student }
  | { ok: false; message: string; fields: StudentFieldErrors }

async function kirim(method: 'POST' | 'PATCH', url: string, body?: unknown): Promise<MuridResult> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.', fields: {} }
  }
  const data = (await res.json().catch(() => null)) as
    | { student?: Student; error?: string; fields?: StudentFieldErrors }
    | null
  if (res.ok && data?.student) return { ok: true, student: data.student }
  if (res.status === 401) {
    return { ok: false, message: 'Sesi berakhir. Silakan masuk lagi; perubahan belum tersimpan.', fields: {} }
  }
  if (res.status === 404) return { ok: false, message: 'Murid tidak ditemukan.', fields: {} }
  return { ok: false, message: data?.error ?? 'Permintaan gagal. Coba lagi.', fields: data?.fields ?? {} }
}

/** Tambah murid. Body TIDAK memuat teacherId — server mengambilnya dari sesi. */
export function tambahMurid(form: StudentForm): Promise<MuridResult> {
  return kirim('POST', '/api/students', form)
}

/** Simpan perubahan profil (name, level, target, phone, notes). */
export function ubahMurid(id: string, form: StudentForm): Promise<MuridResult> {
  return kirim('PATCH', `/api/students/${encodeURIComponent(id)}`, form)
}

/** Arsipkan: server mengisi archivedAt = sekarang. Tidak ada baris yang dihapus. */
export function arsipkanMurid(id: string): Promise<MuridResult> {
  return kirim('POST', `/api/students/${encodeURIComponent(id)}/archive`)
}

/** Kembalikan dari arsip: server mengosongkan archivedAt. */
export function kembalikanMurid(id: string): Promise<MuridResult> {
  return kirim('POST', `/api/students/${encodeURIComponent(id)}/restore`)
}
