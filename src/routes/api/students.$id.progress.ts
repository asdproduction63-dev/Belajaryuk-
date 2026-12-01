// GET /api/students/:id/progress
// → 200 { student, progress, sessions (semua, terbaru → terlama) }
// Murid aktif maupun terarsip, asal milik guru yang login (id murid + teacher_id dari sesi).
// Tanpa sesi → 401; murid guru lain / tidak ada → 404.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { getStudentProgress } from '#/server/progress'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/progress')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          return json(await getStudentProgress(user.id, params.id), { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
