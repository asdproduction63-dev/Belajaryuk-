// POST /api/students/:id/archive → 200 { student }  (status = 'archived')
// Tanpa sesi → 401; murid guru lain / tidak ada → 404.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { setStudentStatus } from '#/server/students'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/archive')({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const student = await setStudentStatus(user.id, params.id, 'archived')
          return json({ student }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
