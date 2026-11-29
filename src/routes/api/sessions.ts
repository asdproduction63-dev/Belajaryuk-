// /api/sessions
//   POST  body: SessionInput (camelCase)      → 201 { session }
//         422 { error, fields: { [field]: pesan } } bila data wajib kurang/tidak valid
//   GET   ?date=YYYY-MM-DD (default hari ini) → 200 { sessions }
import { createFileRoute } from '@tanstack/react-router'
import { todayISO } from '#/lib/setoran'
import { HttpError, errorResponse, getTeacherContext, json } from '#/server/supabase'
import { createSession, isValidDate, listSessionsByDate, validateSessionInput } from '#/server/sessions'

const NO_STORE = { 'cache-control': 'private, no-store' }

export const Route = createFileRoute('/api/sessions')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          let body: unknown
          try {
            body = await request.json()
          } catch {
            throw new HttpError(400, 'Body harus berupa JSON yang valid.')
          }
          const input = validateSessionInput(body, todayISO())
          const ctx = await getTeacherContext(request)
          const session = await createSession(ctx, input)
          return json({ session }, { status: 201, headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      GET: async ({ request }) => {
        try {
          const date = new URL(request.url).searchParams.get('date') ?? todayISO()
          if (!isValidDate(date)) throw new HttpError(400, 'Parameter date harus berformat YYYY-MM-DD.')
          const ctx = await getTeacherContext(request)
          const sessions = await listSessionsByDate(ctx, date)
          return json({ sessions }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
