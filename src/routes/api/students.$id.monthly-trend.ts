// GET /api/students/:id/monthly-trend?month=YYYY-MM
// → 200 TrenPekanan: pekan Senin–Minggu dalam bulan itu yang punya setoran (hanya tanggal di dalam
//   bulan yang dihitung), masing-masing dengan rata-rata tiga nilai, jumlah setoran, dan selisih
//   dibanding pekan bernilai sebelumnya. Pekan tanpa setoran bernilai → noData=true, nilai null.
//   Tanpa sesi → 401; murid guru lain / tidak ada → 404; bulan salah → 400.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { getMonthlyTrend } from '#/server/monthly-recap'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/monthly-trend')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const month = new URL(request.url).searchParams.get('month')
          return json(await getMonthlyTrend(user.id, params.id, month || null), { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
