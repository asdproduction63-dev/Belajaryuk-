// /api/students  — data murid milik guru yang sedang login (sesi Better Auth).
//   GET  ?status=active|archived|all (default: active) → 200 { students: Student[] }
//        - daftar murid aktif:     GET /api/students
//        - daftar murid terarsip:  GET /api/students?status=archived
//   POST body { name (wajib, 1–100), level?, target?, phone?, notes? } → 201 { student } (status selalu 'active')
//        Pemilik = session.user.id dari requireSession; teacherId/teacher_id di body diabaikan.
//        422 { error, fields } bila nama kosong / data tidak valid
// Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json, readJsonObject } from '#/server/http'
import { createStudent, listStudents, parseStatusFilter, validateNewStudent } from '#/server/students'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const status = parseStatusFilter(new URL(request.url).searchParams.get('status'))
          const students = await listStudents(user.id, status)
          return json({ students }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      POST: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const input = validateNewStudent(await readJsonObject(request))
          const student = await createStudent(user.id, input)
          return json({ student }, { status: 201, headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
