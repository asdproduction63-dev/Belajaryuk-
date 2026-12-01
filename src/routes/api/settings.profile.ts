// /api/settings/profile — nama tampilan guru yang sedang masuk (settings.display_name).
//   GET                      → 200 { displayName, username }
//   PUT body { displayName } → 200 { settings }   (422 + fields bila kosong / terlalu pendek / panjang)
// Hanya display_name yang diubah: username & email akun tidak pernah disentuh, dan teacherId
// selalu dari sesi (teacherId/username/email di body diabaikan). Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json, readJsonObject } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getTeacherSettings, updateDisplayName, validateProfileBody } from '#/server/settings'

export const Route = createFileRoute('/api/settings/profile')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const { displayName, username } = await getTeacherSettings(user.id)
          return json({ displayName, username }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },

      PUT: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const displayName = validateProfileBody(await readJsonObject(request))
          return json({ settings: await updateDisplayName(user.id, displayName) }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
