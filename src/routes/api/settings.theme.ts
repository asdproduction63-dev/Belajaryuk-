// /api/settings/theme — preferensi tema guru yang sedang masuk.
//   GET                 → 200 { theme }                     ('light' | 'dark' | 'system', bawaan 'system')
//   PUT body { theme }  → 200 { settings }   (422 bila bukan salah satu dari tiga pilihan)
// teacherId selalu dari sesi; tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json, readJsonObject } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getTeacherSettings, updateTheme, validateThemeBody } from '#/server/settings'

export const Route = createFileRoute('/api/settings/theme')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          return json({ theme: (await getTeacherSettings(user.id)).theme }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      PUT: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const theme = validateThemeBody(await readJsonObject(request))
          return json({ settings: await updateTheme(user.id, theme) }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
