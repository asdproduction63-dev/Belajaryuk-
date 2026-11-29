// DELETE /api/sessions/:id → 204  (dipakai tombol "Urungkan" setelah simpan)
import { createFileRoute } from '@tanstack/react-router'
import { HttpError, errorResponse, getTeacherContext } from '#/server/supabase'
import { deleteSession, isUuid } from '#/server/sessions'

export const Route = createFileRoute('/api/sessions/$id')({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        try {
          if (!isUuid(params.id)) throw new HttpError(404, 'Setoran tidak ditemukan.')
          const ctx = await getTeacherContext(request)
          await deleteSession(ctx, params.id)
          return new Response(null, { status: 204 })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
