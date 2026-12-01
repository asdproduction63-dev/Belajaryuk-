// GET /api/settings → 200 { settings: { displayName, theme, lastBackupAt, username } }
// Membuat baris pengaturan bawaan bila belum ada. Hanya milik guru yang sedang masuk;
// tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getTeacherSettings } from '#/server/settings'

export const Route = createFileRoute('/api/settings')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          return json({ settings: await getTeacherSettings(user.id) }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
