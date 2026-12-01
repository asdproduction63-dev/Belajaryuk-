// /api/sessions  — setoran milik guru yang sedang login (sesi Better Auth).
//   POST  body: SessionInput (camelCase)      → 201 { session }
//         422 { error, fields: { [field]: pesan } } bila data wajib kurang/tidak valid
//         404 bila murid tidak ada / bukan milik guru ini
//   GET   ?date=YYYY-MM-DD (default hari ini) → 200 { sessions }
// Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { todayISO } from '#/lib/setoran'
import { HttpError, NO_STORE, errorResponse, json, readJsonObject } from '#/server/http'
import { createSession, isValidDate, listSessionsByDate, validateSessionInput } from '#/server/sessions'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/sessions')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const input = validateSessionInput(await readJsonObject(request), todayISO())
          const session = await createSession(user.id, input)
          return json({ session }, { status: 201, headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const date = new URL(request.url).searchParams.get('date') ?? todayISO()
          if (!isValidDate(date)) throw new HttpError(400, 'Parameter date harus berformat YYYY-MM-DD.')
          const sessions = await listSessionsByDate(user.id, date)
          return json({ sessions }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
