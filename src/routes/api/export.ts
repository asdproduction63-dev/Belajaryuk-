// GET /api/export → unduhan satu berkas JSON berisi seluruh data guru yang sedang masuk
// (murid aktif & terarsip, semua setoran + nilai, pengaturan), dengan penanda versi dan tanggal.
// Nama berkas: cadangan-ngaji-YYYY-MM-DD.json (tanggal WIB).
// Berkas dikirim langsung sebagai lampiran (Content-Disposition: attachment) — tidak disimpan di
// server, tidak diunggah ke penyimpanan mana pun, tidak ada tautan publik. Waktu cadangan terakhir
// dicatat terpisah oleh POST /api/settings/backup setelah berkas diterima. Tanpa sesi → 401.
import { createFileRoute } from '@tanstack/react-router'
import { exportTeacherData } from '#/server/backup'
import { errorResponse } from '#/server/http'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/export')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { user } = await requireSession(request)
          const { data, filename } = await exportTeacherData(user.id)
          return new Response(JSON.stringify(data, null, 2), {
            headers: {
              'content-type': 'application/json; charset=utf-8',
              'content-disposition': `attachment; filename="${filename}"`,
              'cache-control': 'private, no-store',
              'x-content-type-options': 'nosniff',
            },
          })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
