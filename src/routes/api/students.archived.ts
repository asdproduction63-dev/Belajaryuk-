// GET /api/students/archived → 200 { students: Student[] }
// Hanya murid dengan archivedAt terisi milik guru yang login (terbaru diarsipkan dulu).
// Pemilik = session.user.id dari requireSession. Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { listStudents } from '#/server/students'

export const Route = createFileRoute('/api/students/archived')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const students = await listStudents(user.id, 'archived')
          return json({ students }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
