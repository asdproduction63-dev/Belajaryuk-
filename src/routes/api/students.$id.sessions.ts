// GET /api/students/:id/sessions?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=30&offset=0
// → 200 { student, sessions (terbaru dulu), hasMore, nextOffset }
//   401 tanpa sesi; 404 bila murid tidak ada / bukan milik guru ini
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { listStudentHistory, parseHistoryQuery } from '#/server/sessions'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/sessions')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const q = parseHistoryQuery(new URL(request.url).searchParams)
          const history = await listStudentHistory(user.id, params.id, q)
          return json(history, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
