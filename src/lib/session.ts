// Server function: baca sesi guru dari cookie request (dipakai beforeLoad route halaman).
// Isi handler hanya berjalan di server; dari browser dipanggil lewat RPC.
// Ikut membawa tema & nama tampilan dari tabel settings (tanpa membuat baris baru) agar
// seluruh aplikasi bisa menerapkan tema sejak render server, tanpa kedip.
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { Theme } from '#/lib/pengaturan-validation'
import { auth } from '#/server/auth'
import { isAdmin } from '#/server/kunci-login'
import { readTheme } from '#/server/settings'

export interface CurrentTeacher {
  id: string
  name: string
  username: string | null
  /** settings.display_name; null bila belum diisi. */
  displayName: string | null
  theme: Theme
  /** user.role = 'admin': boleh membuka /admin (tetap dicek ulang di server). */
  isAdmin: boolean
}

export const getCurrentTeacher = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CurrentTeacher | null> => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (!session) return null
    const u = session.user
    const [{ theme, displayName }, admin] = await Promise.all([readTheme(u.id), isAdmin(u.id)])
    return { id: u.id, name: u.name, username: u.username ?? null, displayName, theme, isAdmin: admin }
  },
)
