// /progres/:id — progres satu murid (aktif maupun terarsip) milik guru yang login:
// ringkasan status, grafik perjalanan nilai, dan semua sesi dari terbaru ke terlama. Klik sesi →
// panel detail (data dari GET /api/sessions/:id). Murid guru lain → tidak ditemukan.
import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { GrafikNilai, KeteranganWarna, sesiGrafik } from '#/components/GrafikNilai'
import { PageHeader } from '#/components/PageHeader'
import { PanelDetailSesi } from '#/components/PanelDetailSesi'
import { StatusBadge } from '#/components/StatusBadge'
import { formatSelisih, loadProgresMurid } from '#/lib/progres'
import type { ProgressSession } from '#/lib/progres'
import { KEHADIRAN_LABEL, formatTanggalSesi } from '#/lib/riwayat'

const MATERI_LABEL = { surah: 'Surah', jilid: 'Jilid', halaman: 'Hal.' } as const

export const Route = createFileRoute('/_app/progres/$id')({
  loader: ({ params }) => loadProgresMurid({ data: params.id }),
  head: ({ loaderData }) => ({
    meta: [{ title: `Progres ${loaderData?.student.name ?? 'Murid'} — Ngaji Progress` }],
  }),
  notFoundComponent: ProgresTidakDitemukan,
  component: ProgresMuridPage,
})

function ProgresMuridPage() {
  const { student, progress: p, sessions } = Route.useLoaderData()
  const archived = student.archivedAt !== null
  const [sesiDibuka, setSesiDibuka] = useState<string | null>(null)
  const grafik = sesiGrafik(sessions)

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title={student.name} crumb={{ to: '/progres', label: 'Progres Murid' }} />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {archived && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Murid ini sudah diarsipkan, jadi tidak tampil di daftar Progres Murid. Riwayatnya tetap bisa dilihat di
            sini.
          </p>
        )}

        <section className="grid gap-4 rounded-2xl border border-emerald-100 bg-white p-4 md:grid-cols-[minmax(0,1fr)_auto] md:p-6">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Info label="Nama">{student.name}</Info>
            <Info label="Level">{student.level}</Info>
            <Info label="Target belajar" wide>
              {student.target}
            </Info>
          </dl>
          <div className="rounded-xl bg-emerald-50/70 p-4 md:min-w-56">
            <p className="text-xs text-slate-500">Nilai sesi terakhir</p>
            <p className="flex items-baseline gap-2">
              <span className="text-3xl font-bold">{p.lastScore ?? '—'}</span>
              {p.delta !== null && <span className="text-sm text-slate-500">{formatSelisih(p.delta)} poin</span>}
            </p>
            {p.lastSessionDate && (
              <p className="text-xs text-slate-500">{formatTanggalSesi(p.lastSessionDate, 'short')}</p>
            )}
            <StatusBadge status={p.status} className="mt-2" />
            <p className="mt-2 text-sm text-slate-600">{p.reason}</p>
          </div>
        </section>

        <section aria-labelledby="grafik-title" className="rounded-2xl border border-emerald-100 bg-white p-4 md:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 id="grafik-title" className="font-semibold">
                Perjalanan nilai
              </h2>
              <p className="text-xs text-slate-500">
                Dari sesi terlama (kiri) ke terbaru (kanan). Sesi alpha dan sesi tanpa nilai tidak ditampilkan.
              </p>
            </div>
            {grafik.length >= 2 && <KeteranganWarna sessions={grafik} />}
          </div>
          {grafik.length >= 2 ? (
            <div className="mt-3">
              <GrafikNilai sessions={grafik} onSelect={setSesiDibuka} />
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-emerald-50/70 px-4 py-6 text-center text-sm text-slate-600">
              {grafik.length === 0
                ? 'Grafik akan muncul setelah ada beberapa setoran bernilai.'
                : 'Baru ada 1 setoran bernilai. Grafik akan muncul setelah ada beberapa setoran.'}
            </p>
          )}
        </section>

        <section aria-labelledby="sesi-title" className="rounded-2xl border border-emerald-100 bg-white">
          <div className="border-b border-emerald-50 px-4 py-3">
            <h2 id="sesi-title" className="font-semibold">
              Semua sesi <span className="font-normal text-slate-500">({sessions.length})</span>
            </h2>
            <p className="text-xs text-slate-500">Dari terbaru ke terlama. Klik sesi untuk melihat detailnya.</p>
          </div>

          {sessions.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="font-semibold">Belum ada setoran tercatat</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
                Setoran murid ini akan muncul di sini setelah dicatat di halaman Catat Setoran.
              </p>
            </div>
          ) : (
            <>
              {/* Ponsel: kartu */}
              <ul className="divide-y divide-emerald-50 md:hidden">
                {sessions.map((s) => (
                  <li
                    key={s.id}
                    onClick={() => setSesiDibuka(s.id)}
                    className="cursor-pointer px-4 py-3 hover:bg-emerald-50/50"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <SesiTombol session={s} onOpen={setSesiDibuka} />
                      <Kehadiran value={s.attendance} />
                    </div>
                    <p className="truncate text-sm text-slate-500">{materi(s)}</p>
                    <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <Nilai label="Bacaan" value={s.reading} />
                      <Nilai label="Hafalan" value={s.memorization} />
                      <Nilai label="Tajwid" value={s.tajwid} />
                    </dl>
                  </li>
                ))}
              </ul>

              {/* Desktop: tabel */}
              <div className="hidden md:block">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr className="border-b border-emerald-50">
                      <th scope="col" className="px-4 py-2 font-semibold">Tanggal</th>
                      <th scope="col" className="px-4 py-2 font-semibold">Materi</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Bacaan</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Hafalan</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Tajwid</th>
                      <th scope="col" className="px-4 py-2 font-semibold">Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-50">
                    {sessions.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => setSesiDibuka(s.id)}
                        className="cursor-pointer hover:bg-emerald-50/50"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <SesiTombol session={s} onOpen={setSesiDibuka} />
                        </td>
                        <td className="max-w-64 truncate px-4 py-2.5 text-slate-600">{materi(s)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.reading ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.memorization ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.tajwid ?? '—'}</td>
                        <td className="px-4 py-2.5">
                          <Kehadiran value={s.attendance} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            to="/progres"
            activeOptions={{ exact: true }}
            className="rounded-lg px-4 py-2.5 text-center font-semibold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50"
          >
            ← Kembali ke Progres Murid
          </Link>
          <Link
            to="/murid/$id"
            params={{ id: student.id }}
            className="rounded-lg px-4 py-2.5 text-center font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
          >
            Lihat profil murid
          </Link>
        </div>
      </main>

      <PanelDetailSesi studentId={student.id} sessionId={sesiDibuka} onClose={() => setSesiDibuka(null)} />
    </div>
  )
}

function materi(s: ProgressSession) {
  if (!s.materialDetail) return '—'
  return s.materialType ? `${MATERI_LABEL[s.materialType]} · ${s.materialDetail}` : s.materialDetail
}

/** Tanggal sesi sebagai tombol (bisa dengan keyboard) → buka panel detail. */
function SesiTombol({ session, onOpen }: { session: ProgressSession; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onOpen(session.id)
      }}
      aria-haspopup="dialog"
      className="text-left font-semibold text-slate-800 hover:text-emerald-700 hover:underline"
    >
      {formatTanggalSesi(session.sessionDate, 'short')}
    </button>
  )
}

function Kehadiran({ value }: { value: ProgressSession['attendance'] }) {
  const tone =
    value === 'hadir'
      ? 'bg-emerald-50 text-emerald-700'
      : value === 'izin'
        ? 'bg-amber-50 text-amber-800'
        : 'bg-rose-50 text-rose-700'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{KEHADIRAN_LABEL[value]}</span>
}

function Nilai({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2 py-1.5">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="font-semibold tabular-nums">{value ?? '—'}</dd>
    </div>
  )
}

function Info({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="break-words">{children || <span className="text-slate-400">—</span>}</dd>
    </div>
  )
}

function ProgresTidakDitemukan() {
  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title="Murid tidak ditemukan" crumb={{ to: '/progres', label: 'Progres Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-slate-600">Murid ini tidak ada atau bukan milik akun Anda.</p>
        <Link to="/progres" className="mt-4 inline-block font-semibold text-emerald-700 hover:underline">
          ← Kembali ke Progres Murid
        </Link>
      </main>
    </div>
  )
}
