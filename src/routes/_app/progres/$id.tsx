// /progres/:id — progres satu murid (aktif maupun terarsip) milik guru yang login:
// ringkasan status, grafik perjalanan nilai, dan semua sesi dari terbaru ke terlama. Klik sesi →
// panel detail (data dari GET /api/sessions/:id). Murid guru lain → tidak ditemukan.
import { Link, createFileRoute } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { GrafikNilai, KeteranganWarna, sesiGrafik } from '#/components/GrafikNilai'
import { PageHeader } from '#/components/PageHeader'
import { PanelDetailSesi } from '#/components/PanelDetailSesi'
import { StatusBadge } from '#/components/StatusBadge'
import { formatSelisih, loadProgresMurid } from '#/lib/progres'
import type { ProgressSession } from '#/lib/progres'
import { seo } from '#/lib/seo'
import { KEHADIRAN_LABEL, formatTanggalSesi } from '#/lib/riwayat'

const MATERI_LABEL = { surah: 'Surah', jilid: 'Jilid', halaman: 'Hal.' } as const

export const Route = createFileRoute('/_app/progres/$id')({
  loader: ({ params }) => loadProgresMurid({ data: params.id }),
  head: ({ loaderData }) => ({
    meta: seo({ judul: `Progres ${loaderData?.student.name ?? 'Murid'}` }),
  }),
  notFoundComponent: ProgresTidakDitemukan,
  pendingComponent: () => <KerangkaHalaman judul="Progres Murid" varian="detail" />,
  component: ProgresMuridPage,
})

function ProgresMuridPage() {
  const { student, progress: p, sessions } = Route.useLoaderData()
  const archived = student.archivedAt !== null
  const [sesiDibuka, setSesiDibuka] = useState<string | null>(null)
  const grafik = sesiGrafik(sessions)

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title={student.name} crumb={{ to: '/progres', label: 'Progres Murid' }} />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {archived && (
          <p className="rounded-md bg-sorot px-4 py-3 text-sm text-teks">
            Murid ini sudah diarsipkan, jadi tidak tampil di daftar Progres Murid. Riwayatnya tetap bisa dilihat di
            sini.
          </p>
        )}

        <section className="grid gap-4 rounded-lg border border-garis bg-kartu p-4 md:grid-cols-[minmax(0,1fr)_auto] md:p-6">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Info label="Nama">{student.name}</Info>
            <Info label="Level">{student.level}</Info>
            <Info label="Target belajar" wide>
              {student.target}
            </Info>
          </dl>
          <div className="rounded-md bg-permukaan p-4 md:min-w-56">
            <p className="text-xs text-redup">Nilai sesi terakhir</p>
            <p className="flex items-baseline gap-2">
              <span className="angka text-4xl">{p.lastScore ?? '–'}</span>
              {p.delta !== null && <span className="text-sm text-redup">{formatSelisih(p.delta)} poin</span>}
            </p>
            {p.lastSessionDate && (
              <p className="text-xs text-redup">{formatTanggalSesi(p.lastSessionDate, 'short')}</p>
            )}
            <StatusBadge status={p.status} className="mt-2" />
            <p className="mt-2 text-sm text-redup">{p.reason}</p>
          </div>
        </section>

        <section aria-labelledby="grafik-title" className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 id="grafik-title" className="judul-bagian">
                Perjalanan nilai
              </h2>
              <p className="text-xs text-redup">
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
            <p className="mt-3 rounded-md bg-permukaan px-4 py-6 text-center text-sm text-redup">
              {grafik.length === 0
                ? 'Grafik akan muncul setelah ada beberapa setoran bernilai.'
                : 'Baru ada 1 setoran bernilai. Grafik akan muncul setelah ada beberapa setoran.'}
            </p>
          )}
        </section>

        <section aria-labelledby="sesi-title" className="rounded-lg border border-garis bg-kartu">
          <div className="border-b border-garis px-4 py-3">
            <h2 id="sesi-title" className="judul-bagian">
              Semua sesi <span className="font-normal text-redup">({sessions.length})</span>
            </h2>
            <p className="text-xs text-redup">Dari terbaru ke terlama. Klik sesi untuk melihat detailnya.</p>
          </div>

          {sessions.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="font-semibold">Belum ada setoran tercatat</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
                Setoran murid ini akan muncul di sini setelah dicatat di halaman Catat Setoran.
              </p>
            </div>
          ) : (
            <>
              {/* Ponsel: kartu */}
              <ul className="divide-y divide-garis md:hidden">
                {sessions.map((s) => (
                  <li
                    key={s.id}
                    onClick={() => setSesiDibuka(s.id)}
                    className="cursor-pointer px-4 py-3 hover:bg-latar"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <SesiTombol session={s} onOpen={setSesiDibuka} />
                      <Kehadiran value={s.attendance} />
                    </div>
                    <p className="truncate text-sm text-redup">{materi(s)}</p>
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
                  <thead className="text-left text-xs font-semibold text-redup">
                    <tr className="border-b border-garis">
                      <th scope="col" className="px-4 py-2 font-semibold">Tanggal</th>
                      <th scope="col" className="px-4 py-2 font-semibold">Materi</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Bacaan</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Hafalan</th>
                      <th scope="col" className="px-4 py-2 text-right font-semibold">Tajwid</th>
                      <th scope="col" className="px-4 py-2 font-semibold">Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-garis">
                    {sessions.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => setSesiDibuka(s.id)}
                        className="cursor-pointer hover:bg-latar"
                      >
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <SesiTombol session={s} onOpen={setSesiDibuka} />
                        </td>
                        <td className="max-w-64 truncate px-4 py-2.5 text-redup">{materi(s)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.reading ?? '–'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.memorization ?? '–'}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{s.tajwid ?? '–'}</td>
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
            className="rounded-lg px-4 py-2.5 text-center font-semibold text-redup ring-1 ring-garis-kuat hover:bg-permukaan"
          >
            <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke Progres Murid
          </Link>
          <Link
            to="/murid/$id"
            params={{ id: student.id }}
            className="rounded-lg px-4 py-2.5 text-center font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan"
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
  if (!s.materialDetail) return '–'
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
      className="text-left font-semibold text-teks hover:text-tautan hover:underline"
    >
      {formatTanggalSesi(session.sessionDate, 'short')}
    </button>
  )
}

function Kehadiran({ value }: { value: ProgressSession['attendance'] }) {
  const tone =
    value === 'hadir'
      ? 'bg-info text-teks'
      : value === 'izin'
        ? 'bg-sorot text-teks'
        : 'bg-waspada text-teks'
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone}`}>{KEHADIRAN_LABEL[value]}</span>
}

function Nilai({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-lg bg-permukaan px-2 py-1.5">
      <dt className="text-[11px] text-redup">{label}</dt>
      <dd className="font-semibold tabular-nums">{value ?? '–'}</dd>
    </div>
  )
}

function Info({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-xs text-redup">{label}</dt>
      <dd className="break-words">{children || <span className="text-redup">–</span>}</dd>
    </div>
  )
}

function ProgresTidakDitemukan() {
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Murid tidak ditemukan" crumb={{ to: '/progres', label: 'Progres Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-redup">Murid ini tidak ada atau bukan milik akun Anda.</p>
        <Link to="/progres" className="mt-4 inline-block font-semibold text-tautan hover:underline">
          <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke Progres Murid
        </Link>
      </main>
    </div>
  )
}
