// /api/students/:id  — detail & ubah profil murid milik guru yang sedang login.
//   GET                                        → 200 { student }
//   PATCH body { name?, level?, target?, phone?, notes? } → 200 { student }   (422 bila tidak valid)
// Status diubah lewat /archive dan /restore. Tanpa sesi → 401; murid guru lain → 404.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json, readJsonObject } from '#/server/http'
import { getStudent, updateStudent, validateStudentPatch } from '#/server/students'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const student = await getStudent(user.id, params.id)
          return json({ student }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      PATCH: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const patch = validateStudentPatch(await readJsonObject(request))
          const student = await updateStudent(user.id, params.id, patch)
          return json({ student }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
