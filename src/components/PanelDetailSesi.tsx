// Panel detail satu sesi setoran (jendela <dialog>): lembar bawah di ponsel, panel samping kanan
// di desktop. Data diambil dari GET /api/sessions/:id — server mencocokkan id sesi + teacher_id
// dari sesi login, jadi setoran guru lain → 404 dan panel menampilkan "tidak ditemukan".
// Tutup: tombol ×, tombol "Tutup", tombol Esc, atau klik area gelap di luar panel.
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { KEHADIRAN_LABEL, formatTanggalSesi } from '#/lib/riwayat'
import { scoreLabel } from '#/lib/score'
import { SessionApiError, getSession } from '#/lib/setoran'
import type { Session } from '#/lib/setoran'

const JENIS_MATERI = { surah: 'Surah', jilid: 'Jilid Iqro', halaman: 'Halaman mushaf' } as const

type Muat =
  | { state: 'loading' }
  | { state: 'ok'; session: Session }
  | { state: 'error'; message: string; retry: boolean }

export function PanelDetailSesi({
  studentId,
  sessionId,
  onClose,
}: {
  studentId: string
  /** null → panel tertutup. */
  sessionId: string | null
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [muat, setMuat] = useState<Muat>({ state: 'loading' })
  const [ulang, setUlang] = useState(0)

  // Buka / tutup dialog bawaan browser (fokus terkunci di panel, Esc menutup).
  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (sessionId && !dlg.open) dlg.showModal()
    if (!sessionId && dlg.open) dlg.close()
    if (!sessionId) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [sessionId])

  // Ambil detail dari endpoint setiap kali sesi yang dibuka berganti.
  useEffect(() => {
    if (!sessionId) return
    const ctrl = new AbortController()
    setMuat({ state: 'loading' })
    getSession(sessionId, ctrl.signal)
      .then((session) => {
        // Pengaman tambahan: setoran harus milik murid di halaman ini.
        if (session.studentId !== studentId) {
          setMuat({ state: 'error', message: 'Setoran tidak ditemukan atau bukan milik akun Anda.', retry: false })
        } else {
          setMuat({ state: 'ok', session })
        }
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return
        if (err instanceof SessionApiError && err.status === 404) {
          setMuat({ state: 'error', message: 'Setoran tidak ditemukan atau bukan milik akun Anda.', retry: false })
        } else if (err instanceof SessionApiError && err.status === 401) {
          setMuat({ state: 'error', message: 'Sesi login Anda sudah berakhir. Silakan masuk lagi.', retry: false })
        } else {
          setMuat({ state: 'error', message: 'Gagal memuat detail sesi. Periksa koneksi lalu coba lagi.', retry: true })
        }
      })
    return () => ctrl.abort()
  }, [sessionId, studentId, ulang])

  const s = muat.state === 'ok' ? muat.session : null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="panel-sesi-judul"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault() // Esc → tutup lewat state agar tetap sinkron
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose() // klik area gelap di luar panel
      }}
      className="mx-0 mb-0 mt-auto max-h-[88dvh] w-full max-w-full overflow-hidden rounded-t-2xl bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-900/40 sm:my-0 sm:ml-auto sm:mr-0 sm:h-dvh sm:max-h-dvh sm:max-w-md sm:rounded-none sm:rounded-l-2xl"
    >
      <div className="flex max-h-[88dvh] flex-col sm:h-dvh sm:max-h-dvh">
        <header className="flex items-start justify-between gap-3 border-b border-emerald-100 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Detail setoran</p>
            <h2 id="panel-sesi-judul" className="truncate text-lg font-bold">
              {s ? formatTanggalSesi(s.sessionDate) : muat.state === 'loading' ? 'Memuat…' : 'Detail sesi'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="-mr-1 shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3" aria-live="polite" aria-busy={muat.state === 'loading'}>
          {muat.state === 'loading' && (
            <div className="space-y-3 py-2" role="status">
              <span className="sr-only">Memuat detail sesi…</span>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          )}

          {muat.state === 'error' && (
            <div className="py-8 text-center">
              <p className="text-slate-600">{muat.message}</p>
              {muat.retry && (
                <button
                  type="button"
                  onClick={() => setUlang((n) => n + 1)}
                  className="mt-3 rounded-lg px-4 py-2 font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
                >
                  Coba lagi
                </button>
              )}
            </div>
          )}

          {s && (
            <>
              <dl className="divide-y divide-emerald-50">
                <Baris label="Tanggal sesi">{formatTanggalSesi(s.sessionDate)}</Baris>
                <Baris label="Kehadiran">{KEHADIRAN_LABEL[s.attendance]}</Baris>
                <Baris label="Jenis materi">{s.materialType ? JENIS_MATERI[s.materialType] : null}</Baris>
                <Baris label="Detail materi">{s.materialDetail}</Baris>
                <Baris label="Nilai bacaan">{skor(s.readingScore)}</Baris>
                <Baris label="Nilai hafalan">{skor(s.memorizationScore)}</Baris>
              </dl>

              <h3 className="mt-4 text-sm font-semibold text-emerald-800">Catatan Bacaan &amp; Tajwid</h3>
              <dl className="divide-y divide-emerald-50">
                <Baris label="Nilai makhraj">{skor(s.tajwidMakhraj)}</Baris>
                <Baris label="Nilai hukum bacaan">{skor(s.tajwidHukum)}</Baris>
                <Baris label="Nilai tajwid gabungan">
                  {s.tajwidScore === null ? null : (
                    <span>
                      {skor(s.tajwidScore)}
                      <span className="block text-xs text-slate-500">
                        {s.tajwidMakhraj !== null && s.tajwidHukum !== null
                          ? 'Rata-rata makhraj & hukum bacaan'
                          : 'Dari satu nilai yang diisi'}
                      </span>
                    </span>
                  )}
                </Baris>
                <Baris label="Catatan kesalahan bacaan">
                  {s.readingNotes && <span className="whitespace-pre-line">{s.readingNotes}</span>}
                </Baris>
                <Baris label="PR / tugas rumah">
                  {s.homework && <span className="whitespace-pre-line">{s.homework}</span>}
                </Baris>
              </dl>
            </>
          )}
        </div>

        <footer className="flex flex-col gap-2 border-t border-emerald-100 px-4 py-3 sm:flex-row-reverse">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 sm:flex-1"
          >
            Tutup
          </button>
          {s && (
            <Link
              to="/murid/$id/sesi/$sesiId"
              params={{ id: studentId, sesiId: s.id }}
              className="rounded-lg px-4 py-2.5 text-center font-semibold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50 sm:flex-1"
            >
              Buka halaman detail
            </Link>
          )}
        </footer>
      </div>
    </dialog>
  )
}

function skor(value: number | null): ReactNode {
  if (value === null) return null
  return (
    <span>
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="ml-2 text-xs text-slate-500">{scoreLabel(value).text}</span>
    </span>
  )
}

function Baris({ label, children }: { label: string; children: ReactNode }) {
  const kosong = children === '' || children === null || children === undefined || children === false
  return (
    <div className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-3 py-2.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words">
        {kosong ? <span className="italic text-slate-400">belum diisi</span> : children}
      </dd>
    </div>
  )
}
