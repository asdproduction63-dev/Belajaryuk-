// /api/admin/akun-terkunci — khusus admin (user.role = 'admin').
//   GET → 200 { accounts: AkunTerkunci[] }  akun terkunci / punya percobaan gagal
// Tanpa sesi → 401; bukan admin → 403.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { daftarAkunBermasalah } from '#/server/kunci-login'
import { requireAdmin } from '#/server/require-session'

export const Route = createFileRoute('/api/admin/akun-terkunci')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          await requireAdmin(request)
          return json({ accounts: await daftarAkunBermasalah() }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
