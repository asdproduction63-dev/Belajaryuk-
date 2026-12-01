// GET /api/students/:id/monthly-summary?month=YYYY-MM
// → 200 RingkasanBulanan: rata-rata reading/memorization/tajwid sebulan (hanya sesi bukan-alpha
//   yang bernilai) + jumlah setoran, hadir, izin, alpha. Tanpa `month` = bulan berjalan; bulan di
//   masa depan dibatasi ke bulan berjalan. Tanpa sesi → 401; murid guru lain / tidak ada → 404;
//   bulan salah → 400.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { getMonthlySummary } from '#/server/monthly-recap'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/monthly-summary')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const month = new URL(request.url).searchParams.get('month')
          return json(await getMonthlySummary(user.id, params.id, month || null), { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
