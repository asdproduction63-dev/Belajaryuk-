// /murid/:id/sesi/:sesiId — detail lengkap satu sesi setoran (dibuka dari Riwayat Catatan).
// Setoran dicari dengan id sesi + id murid + teacher_id dari sesi login; selain itu → tidak ditemukan.
import { Link, createFileRoute } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import type { ReactNode } from 'react'
import { PageHeader } from '#/components/PageHeader'
import { KEHADIRAN_LABEL, formatTanggalSesi, loadDetailSesi } from '#/lib/riwayat'
import { scoreLabel } from '#/lib/score'
import { seo } from '#/lib/seo'

const MATERI_LABEL = { surah: 'Surah', jilid: 'Jilid Iqro', halaman: 'Halaman mushaf' } as const

export const Route = createFileRoute('/_app/murid/$id/sesi/$sesiId')({
  loader: ({ params }) => loadDetailSesi({ data: { studentId: params.id, sessionId: params.sesiId } }),
  head: ({ loaderData }) => ({
    meta: seo({
        judul: loaderData
          ? `Setoran ${loaderData.student.name}, ${formatTanggalSesi(loaderData.session.sessionDate, 'short')}`
          : 'Detail Setoran',
    }),
  }),
  notFoundComponent: SesiTidakDitemukan,
  pendingComponent: () => <KerangkaHalaman judul="Setoran" varian="profil" />,
  component: DetailSesiPage,
})

function DetailSesiPage() {
  const { student, session: s } = Route.useLoaderData()
  const archived = student.archivedAt !== null

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader
        title={`Setoran ${student.name}`}
        crumb={archived ? { to: '/murid/arsip', label: 'Arsip Murid' } : { to: '/murid', label: 'Data Murid' }}
      />

      <main className="mx-auto max-w-xl space-y-4 px-4 py-4 md:py-6">
        <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
          <p className="text-sm text-redup">Tanggal sesi</p>
          <p className="text-lg font-semibold">{formatTanggalSesi(s.sessionDate)}</p>
          <p className="text-xs text-redup">
            Dicatat pukul{' '}
            {new Date(s.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
          </p>

          <dl className="mt-4 divide-y divide-garis">
            <Row label="Kehadiran">{KEHADIRAN_LABEL[s.attendance]}</Row>
            <Row label="Materi">
              {s.materialType && s.materialDetail ? `${MATERI_LABEL[s.materialType]} · ${s.materialDetail}` : null}
            </Row>
            <Row label="Nilai bacaan">
              {skor(s.readingScore)}
            </Row>
            <Row label="Nilai hafalan">
              {skor(s.memorizationScore)}
            </Row>
          </dl>
        </section>

        <section
          aria-labelledby="tajwid-title"
          className="rounded-lg border border-garis bg-kartu p-4 md:p-6"
        >
          <h2 id="tajwid-title" className="judul-bagian">
            Catatan Bacaan &amp; Tajwid
          </h2>
          <dl className="mt-2 divide-y divide-garis">
            <Row label="Nilai makhraj">
              {skor(s.tajwidMakhraj)}
            </Row>
            <Row label="Nilai hukum bacaan">
              {skor(s.tajwidHukum)}
            </Row>
            <Row label="Nilai tajwid">
              {s.tajwidScore === null ? null : (
                <span>
                  {skor(s.tajwidScore)}
                  <span className="ml-2 text-xs text-redup">
                    {s.tajwidMakhraj !== null && s.tajwidHukum !== null
                      ? 'rata-rata makhraj & hukum bacaan'
                      : 'dari satu nilai yang diisi'}
                  </span>
                </span>
              )}
            </Row>
            <Row label="Kesalahan bacaan">
              {s.readingNotes && <span className="whitespace-pre-line">{s.readingNotes}</span>}
            </Row>
            <Row label="PR / tugas rumah">
              {s.homework && <span className="whitespace-pre-line">{s.homework}</span>}
            </Row>
          </dl>
        </section>

        <Link
          to="/murid/$id"
          params={{ id: student.id }}
          activeOptions={{ exact: true }}
          className="block rounded-lg px-4 py-2.5 text-center font-semibold text-redup ring-1 ring-garis-kuat hover:bg-permukaan sm:inline-block"
        >
          <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke profil {student.name}
        </Link>
      </main>
    </div>
  )
}

function skor(value: number | null): ReactNode {
  if (value === null) return null
  const label = scoreLabel(value)
  return (
    <span>
      <span className="font-semibold">{value}</span>
      <span className="ml-2 text-xs text-redup">{label.text}</span>
    </span>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  const empty = children === '' || children === null || children === undefined || children === false
  return (
    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-redup">{label}</dt>
      <dd className="min-w-0 break-words">{empty ? <span className="text-redup">–</span> : children}</dd>
    </div>
  )
}

function SesiTidakDitemukan() {
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Setoran tidak ditemukan" crumb={{ to: '/murid', label: 'Data Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-redup">Catatan setoran ini tidak ada atau bukan milik akun Anda.</p>
        <Link to="/murid" className="mt-4 inline-block font-semibold text-tautan hover:underline">
          <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke daftar murid
        </Link>
      </main>
    </div>
  )
}
