// GET /api/progress?sort=name_asc|name_desc&status=perlu_perhatian
// → 200 { students: [{ id, name, level, progress: { status, lastScore, delta, reason, … } }] }
// Hanya murid AKTIF (archived_at kosong) milik guru yang login; teacherId dari sesi.
// `status` opsional menyaring hasil (mis. hanya perlu_perhatian). Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { listProgress, parseProgressQuery } from '#/server/progress'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/progress')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const query = parseProgressQuery(new URL(request.url).searchParams)
          const students = await listProgress(user.id, query)
          return json({ students }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
