// GET /api/pengaturan/cadangan → unduhan satu berkas JSON berisi seluruh data guru yang sedang masuk:
// murid (aktif & terarsip) beserta data dasarnya, semua catatan setoran, dan pengaturan.
// Nama berkas: cadangan-ngaji-YYYY-MM-DD.json (tanggal WIB), dikirim sebagai lampiran
// (Content-Disposition: attachment) — tidak disimpan di server, tidak ada tautan publik, tidak di-cache.
// Hanya GET (metode lain → 405). Hanya guru yang sedang masuk: sesi diperiksa PALING DULU; tanpa sesi
// aktif (belum masuk, kuki palsu/kedaluwarsa) → 401 berisi pesan berbahasa Indonesia, dan tidak ada
// query data maupun berkas yang dibuat. Guru SELALU dari sesi; query string/body diabaikan, dan
// setiap query di exportTeacherData difilter teacher_id pemilik sesi.
// Isi: { versi, dibuat_pada, guru, pengaturan, murid: [], setoran: [] } (lihat buatCadanganGuru di
// #/server/backup). Data diambil dengan query & filter yang sama seperti GET /api/export.
// Endpoint ini TIDAK memperbarui penanda "cadangan terakhir" (settings.last_backup_at) — hanya
// membacanya ke dalam berkas. Penanda itu dicatat terpisah oleh POST /api/settings/backup supaya
// bisa diuji sendiri.
import { createFileRoute } from '@tanstack/react-router'
import { buatCadanganGuru } from '#/server/backup'
import { HttpError, NO_STORE, errorResponse, json } from '#/server/http'
import { requireSession } from '#/server/require-session'

const PESAN_BELUM_MASUK =
  'Anda belum masuk atau sesi Anda sudah berakhir. Silakan masuk lagi untuk mengunduh cadangan.'

export const Route = createFileRoute('/api/pengaturan/cadangan')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // 1) Pastikan guru sedang masuk. Gagal → 401, berhenti di sini (tanpa berkas).
        let teacherId: string
        try {
          teacherId = (await requireSession(request)).user.id
        } catch (err) {
          if (err instanceof HttpError && err.status === 401) {
            return json({ error: PESAN_BELUM_MASUK }, { status: 401, headers: NO_STORE })
          }
          return errorResponse(err)
        }
        // 2) Susun berkas hanya dari data milik guru ini.
        try {
          const { data, filename } = await buatCadanganGuru(teacherId)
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
      // Metode selain GET (dan HEAD) ditolak tegas, alih-alih jatuh ke halaman aplikasi.
      ANY: () => json({ error: 'Metode tidak didukung. Gunakan GET.' }, { status: 405, headers: { allow: 'GET, HEAD' } }),
    },
  },
})
