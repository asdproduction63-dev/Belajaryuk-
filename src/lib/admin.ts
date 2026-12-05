// Data & aksi halaman admin (khusus admin): /admin (akun terkunci + buka kunci) dan /admin/pengguna.
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { AkunTerkunci } from '#/server/kunci-login'
import { daftarAkunBermasalah } from '#/server/kunci-login'
import { requireAdmin } from '#/server/require-session'
import { ringkasanPengguna } from '#/server/admin-pengguna'

export type { AkunTerkunci }

export const loadAkunTerkunci = createServerFn({ method: 'GET' }).handler(async (): Promise<AkunTerkunci[]> => {
  await requireAdmin(getRequestHeaders())
  return daftarAkunBermasalah()
})

export async function bukaKunciAkun(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  let res: Response
  try {
    res = await fetch(`/api/admin/akun-terkunci/${encodeURIComponent(id)}/buka`, { method: 'POST' })
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.' }
  }
  if (res.ok) return { ok: true }
  const data = (await res.json().catch(() => null)) as { error?: string } | null
  return { ok: false, message: data?.error ?? 'Gagal membuka kunci. Coba lagi.' }
}

export type { AkunPengguna, RingkasanPengguna } from '#/server/admin-pengguna'

export const loadRingkasanPengguna = createServerFn({ method: 'GET' }).handler(async () => {
  await requireAdmin(getRequestHeaders())
  return ringkasanPengguna()
})
