// Riwayat catatan setoran di halaman profil murid: terbaru → terlama.
// Tiap baris membuka detail lengkap satu sesi (/murid/:id/sesi/:sesiId).
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { KEHADIRAN_LABEL, formatTanggalSesi, muatRiwayatBerikutnya } from '#/lib/riwayat'
import type { RiwayatPage } from '#/lib/riwayat'
import type { Session } from '#/lib/setoran'

export function RiwayatCatatan({ studentId, initial }: { studentId: string; initial: RiwayatPage }) {
  const [page, setPage] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function muatLagi() {
    if (page.nextOffset === null) return
    setLoading(true)
    setError(null)
    try {
      const next = await muatRiwayatBerikutnya(studentId, page.nextOffset)
      setPage((p) => ({ ...next, sessions: [...p.sessions, ...next.sessions] }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section aria-labelledby="riwayat-title" className="rounded-2xl border border-emerald-100 bg-white">
      <div className="border-b border-emerald-50 px-4 py-3">
        <h2 id="riwayat-title" className="font-semibold">
          Riwayat Catatan
        </h2>
        <p className="text-xs text-slate-500">Dari sesi terbaru ke terlama. Ketuk satu sesi untuk melihat detailnya.</p>
      </div>

      {page.sessions.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="font-semibold">Belum ada catatan setoran</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            Catatan bacaan, nilai tajwid, dan PR akan muncul di sini setelah Anda mencatat setoran murid ini di halaman
            Catat Setoran.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-emerald-50">
          {page.sessions.map((s) => (
            <li key={s.id}>
              <RiwayatRow studentId={studentId} session={s} />
            </li>
          ))}
        </ul>
      )}

      {(page.hasMore || error) && (
        <div className="border-t border-emerald-50 px-4 py-3 text-center">
          {error && (
            <p role="alert" className="mb-2 text-sm text-rose-700">
              {error}
            </p>
          )}
          {page.hasMore && (
            <button
              type="button"
              onClick={muatLagi}
              disabled={loading}
              className="text-sm font-semibold text-emerald-700 hover:underline disabled:opacity-60"
            >
              {loading ? 'Memuat…' : 'Tampilkan sesi lebih lama'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function RiwayatRow({ studentId, session: s }: { studentId: string; session: Session }) {
  const hadir = s.attendance === 'hadir'
  return (
    <Link
      to="/murid/$id/sesi/$sesiId"
      params={{ id: studentId, sesiId: s.id }}
      className="group block px-4 py-3 hover:bg-emerald-50/60 focus-visible:bg-emerald-50/60"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold group-hover:text-emerald-700 group-hover:underline">
          {formatTanggalSesi(s.sessionDate, 'short')}
        </p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {hadir ? (
            <>
              <Badge label="Bacaan" value={s.readingScore} />
              <Badge label="Tajwid" value={s.tajwidScore} />
            </>
          ) : (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
              {KEHADIRAN_LABEL[s.attendance]}
            </span>
          )}
        </div>
      </div>
      {s.materialDetail && <p className="truncate text-sm text-slate-500">{s.materialDetail}</p>}
      <p className="mt-1 line-clamp-2 text-sm">
        <span className="text-slate-500">Kesalahan bacaan: </span>
        {s.readingNotes ?? <span className="text-slate-400">—</span>}
      </p>
      <p className="line-clamp-2 text-sm">
        <span className="text-slate-500">PR: </span>
        {s.homework ?? <span className="text-slate-400">—</span>}
      </p>
    </Link>
  )
}

function Badge({ label, value }: { label: string; value: number | null }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 font-medium ${
        value === null ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-800'
      }`}
    >
      {label} {value ?? '—'}
    </span>
  )
}
