// /api/admin/akun-terkunci/:id/buka — khusus admin.
//   POST → 200 { ok: true }  kosongkan hitungan salah sandi & semua kunci akun :id
// Tanpa sesi → 401; bukan admin → 403; akun tidak ada → 404.
import { createFileRoute } from '@tanstack/react-router'
import { HttpError, NO_STORE, errorResponse, json } from '#/server/http'
import { bukaKunci } from '#/server/kunci-login'
import { requireAdmin } from '#/server/require-session'

export const Route = createFileRoute('/api/admin/akun-terkunci/$id/buka')({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        try {
          // Cookie sesi SameSite=Lax sudah menolak POST lintas situs; cek Origin sebagai lapis kedua
          // karena aksi ini membuka akun orang lain.
          const origin = request.headers.get('origin')
          if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Asal permintaan tidak dikenal.')
          const { user } = await requireAdmin(request)
          await bukaKunci(params.id)
          console.info(`[admin] ${user.id} membuka kunci akun ${params.id}`)
          return json({ ok: true }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
