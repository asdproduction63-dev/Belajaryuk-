// Tipe, server function halaman Pengaturan, dan pemanggil endpoint dari browser.
// Server: #/server/settings (tabel settings) & #/server/backup (ekspor). Semua lewat requireSession.
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { Theme } from '#/lib/pengaturan-validation'
import { requireSession } from '#/server/require-session'
import { getTeacherSettings } from '#/server/settings'

export interface PengaturanGuru {
  /** null = belum diisi (laporan memakai username sebagai cadangan). */
  displayName: string | null
  theme: Theme
  /** ISO; null = belum pernah mengunduh salinan data. */
  lastBackupAt: string | null
  /** Username akun (hanya ditampilkan, tidak bisa diubah di sini). */
  username: string | null
  /** ID anggota berupa angka saja; tampilkan lewat tampilIdAnggota. */
  memberId: string | null
  /** Nomor WhatsApp terverifikasi (628…) untuk pemulihan kata sandi; null = belum ditautkan. */
  phoneNumber: string | null
}

export const loadPengaturan = createServerFn({ method: 'GET' }).handler(async (): Promise<PengaturanGuru> => {
  const { user } = await requireSession(getRequestHeaders())
  return getTeacherSettings(user.id)
})

export class PengaturanApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

/** Pesan yang bisa dimengerti guru untuk setiap jenis kegagalan — tanpa kode kesalahan. */
function pesanStatus(status: number): string {
  if (status === 401) return 'Sesi Anda sudah berakhir. Silakan masuk lagi, lalu coba sekali lagi.'
  if (status === 403) return 'Anda tidak punya izin untuk tindakan ini.'
  if (status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi beberapa saat lagi.'
  return 'Permintaan tidak bisa diproses. Muat ulang halaman lalu coba lagi.'
}

export const PESAN_TANPA_KONEKSI = 'Tidak tersambung ke server. Periksa koneksi internet lalu coba lagi.'

async function apiError(res: Response): Promise<PengaturanApiError> {
  const body = (await res.json().catch(() => null)) as { error?: string; fields?: Record<string, string> } | null
  // Pesan validasi (422) dari server sudah berbahasa Indonesia & spesifik; selain itu pakai pesan umum.
  const message = res.status === 422 && body?.error ? body.error : pesanStatus(res.status)
  return new PengaturanApiError(message, res.status, body?.fields ?? {})
}

/** fetch yang mengubah kegagalan jaringan menjadi PengaturanApiError berbahasa Indonesia. */
async function ambil(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init)
  } catch {
    throw new PengaturanApiError(PESAN_TANPA_KONEKSI, 0)
  }
}

async function put(path: string, body: unknown): Promise<PengaturanGuru> {
  const res = await ambil(path, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw await apiError(res)
  return ((await res.json()) as { settings: PengaturanGuru }).settings
}

/** PUT /api/settings/profile — hanya nama tampilan; teacherId dari sesi. */
export const simpanNamaTampilan = (displayName: string) => put('/api/settings/profile', { displayName })

/** PUT /api/settings/theme */
export const simpanTema = (theme: Theme) => put('/api/settings/theme', { theme })

/**
 * Unduh cadangan: GET /api/export → berkas JSON diterima utuh sebagai blob lokal lalu disimpan ke
 * perangkat (bukan tautan publik; blob URL hanya berlaku di tab ini & dicabut sesudahnya). Setelah
 * itu POST /api/settings/backup mencatat waktunya. Mengembalikan waktu tercatat (null bila berkas
 * sudah terunduh tetapi pencatatan waktunya gagal).
 */
export async function unduhCadangan(): Promise<{ filename: string; backupAt: string | null }> {
  const res = await ambil('/api/export', { cache: 'no-store' })
  if (!res.ok) throw await apiError(res)
  let blob: Blob
  try {
    blob = await res.blob() // menunggu seluruh isi berkas; putus di tengah → gagal, tidak dicatat
  } catch {
    throw new PengaturanApiError(PESAN_TANPA_KONEKSI, 0)
  }
  const filename =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'cadangan-ngaji.json'
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  try {
    const tanda = await ambil('/api/settings/backup', { method: 'POST' })
    if (!tanda.ok) return { filename, backupAt: null }
    return { filename, backupAt: ((await tanda.json()) as { settings: PengaturanGuru }).settings.lastBackupAt }
  } catch {
    return { filename, backupAt: null }
  }
}
