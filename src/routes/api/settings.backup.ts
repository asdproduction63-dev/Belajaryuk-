// POST /api/settings/backup → 200 { settings } — catat "cadangan terakhir" = waktu server saat ini.
// Dipanggil browser SETELAH berkas dari GET /api/export selesai diterima, sehingga unduhan yang
// gagal di tengah jalan tidak tercatat. Tidak menerima isi apa pun (waktu dari jam server, guru
// dari sesi). Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { requireSession } from '#/server/require-session'
import { getTeacherSettings, markBackup } from '#/server/settings'

export const Route = createFileRoute('/api/settings/backup')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          await markBackup(user.id, new Date())
          return json({ settings: await getTeacherSettings(user.id) }, { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
