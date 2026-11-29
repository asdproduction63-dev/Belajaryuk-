// GET /api/students/:id/sessions?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=30&offset=0
// → 200 { student, sessions (terbaru dulu), hasMore, nextOffset }
//   404 bila murid tidak ada / bukan milik guru ini
import { createFileRoute } from '@tanstack/react-router'
import { HttpError, errorResponse, getTeacherContext, json } from '#/server/supabase'
import { isUuid, listStudentHistory, parseHistoryQuery } from '#/server/sessions'

export const Route = createFileRoute('/api/students/$id/sessions')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          if (!isUuid(params.id)) throw new HttpError(404, 'Murid tidak ditemukan.')
          const q = parseHistoryQuery(new URL(request.url).searchParams)
          const ctx = await getTeacherContext(request)
          const history = await listStudentHistory(ctx, params.id, q)
          return json(history, { headers: { 'cache-control': 'private, no-store' } })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
