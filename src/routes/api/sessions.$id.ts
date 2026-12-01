// /api/sessions/:id — satu setoran milik guru yang sedang login.
//   GET    → 200 { session }  (termasuk catatan kesalahan bacaan, nilai tajwid, PR)
//   DELETE → 204              (dipakai tombol "Urungkan" setelah simpan)
// Tanpa sesi → 401; setoran guru lain / tidak ada → 404 (dicari dengan id + teacher_id dari sesi).
import { createFileRoute } from '@tanstack/react-router'
import { HttpError, NO_STORE, errorResponse, json } from '#/server/http'
import { deleteSession, getSessionById, isUuid } from '#/server/sessions'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/sessions/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const session = await getSessionById(user.id, params.id)
          return json({ session }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      DELETE: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          if (!isUuid(params.id)) throw new HttpError(404, 'Setoran tidak ditemukan.')
          await deleteSession(user.id, params.id)
          return new Response(null, { status: 204 })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
