// GET /api/students/:id/weekly-recap?date=YYYY-MM-DD
// → 200 RekapMingguan untuk pekan (Senin–Minggu, Asia/Jakarta) yang berisi `date`;
//   tanpa `date` = pekan berjalan; pekan di masa depan dibatasi ke pekan berjalan.
// Rata-rata hanya dari sesi bukan-alpha yang bernilai; pekan tanpa setoran → hasData=false
// dan nilai null. Tanpa sesi → 401; murid guru lain / tidak ada → 404; tanggal salah → 400.
import { createFileRoute } from '@tanstack/react-router'
import { NO_STORE, errorResponse, json } from '#/server/http'
import { getWeeklyRecap } from '#/server/recap'
import { requireSession } from '#/server/require-session'

export const Route = createFileRoute('/api/students/$id/weekly-recap')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { user } = await requireSession(request)
          const date = new URL(request.url).searchParams.get('date')
          return json(await getWeeklyRecap(user.id, params.id, date || null), { headers: NO_STORE })
        } catch (err) {
          return errorResponse(err)
        }
      },
    },
  },
})
