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

async function apiError(res: Response): Promise<PengaturanApiError> {
  const body = (await res.json().catch(() => null)) as { error?: string; fields?: Record<string, string> } | null
  const fallback =
    res.status === 401 ? 'Sesi Anda sudah berakhir. Silakan masuk lagi.' : `Permintaan gagal (kode ${res.status}).`
  return new PengaturanApiError(body?.error ?? fallback, res.status, body?.fields ?? {})
}

async function put(path: string, body: unknown): Promise<PengaturanGuru> {
  const res = await fetch(path, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw await apiError(res)
  return ((await res.json()) as { settings: PengaturanGuru }).settings
}

/** PUT /api/settings/profile — hanya nama tampilan; teacherId dari sesi. */
export const simpanNamaTampilan = (displayName: string) => put('/api/settings/profile', { displayName })

/** PUT /api/settings/theme */
export const simpanTema = (theme: Theme) => put('/api/settings/theme', { theme })

/**
 * GET /api/export → unduh berkas JSON langsung ke perangkat (blob lokal, bukan tautan publik).
 * Mengembalikan waktu cadangan yang dicatat server.
 */
export async function unduhSalinanData(): Promise<{ backupAt: string; filename: string }> {
  const res = await fetch('/api/export', { cache: 'no-store' })
  if (!res.ok) throw await apiError(res)
  const blob = await res.blob()
  const filename =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'ngaji-progress-cadangan.json'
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
  return { backupAt: res.headers.get('x-backup-at') ?? new Date().toISOString(), filename }
}
