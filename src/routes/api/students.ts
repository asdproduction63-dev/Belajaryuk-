// GET /api/students?status=active|archived|all  (default: active)
// Respons: { students: Student[] }  — Student = { id, name, level, target, status }
import { createFileRoute } from '@tanstack/react-router'
import { errorResponse, getTeacherContext, json } from '#/server/supabase'
import { listStudents, parseStatusFilter } from '#/server/students'

export const Route = createFileRoute('/api/students')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const status = parseStatusFilter(new URL(request.url).searchParams.get('status'))
          const ctx = await getTeacherContext(request)
          const students = await listStudents(ctx, status)
          return json({ students }, { headers: { 'cache-control': 'private, no-store' } })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
