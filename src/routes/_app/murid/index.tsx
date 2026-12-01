// /murid — Data Murid: daftar murid AKTIF (archivedAt kosong) milik guru yang login.
import { Link, createFileRoute } from '@tanstack/react-router'
import { Notice, PageHeader } from '#/components/PageHeader'
import { StudentList } from '#/components/StudentList'
import { loadDaftarMurid } from '#/lib/murid'

interface Search {
  baru?: string // id murid yang baru ditambahkan → sorot + konfirmasi
  diarsipkan?: string // nama murid yang baru diarsipkan → konfirmasi
}

export const Route = createFileRoute('/_app/murid/')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.baru === 'string' ? { baru: s.baru } : {}),
    ...(typeof s.diarsipkan === 'string' ? { diarsipkan: s.diarsipkan } : {}),
  }),
  // Pesan konfirmasi ikut jadi kunci cache → setelah menambah/mengarsipkan, daftar
  // selalu dimuat ulang dari server sehingga perubahannya langsung terlihat.
  loaderDeps: ({ search }) => search,
  loader: async () => ({ students: await loadDaftarMurid() }),
  head: () => ({ meta: [{ title: 'Data Murid — Ngaji Progress' }] }),
  component: DaftarMuridPage,
})

function TambahMuridButton({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/murid/tambah"
      className={`inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 ${className}`}
    >
      <span aria-hidden="true">+</span> Tambah Murid
    </Link>
  )
}

function DaftarMuridPage() {
  const { students } = Route.useLoaderData()
  const { baru, diarsipkan } = Route.useSearch()
  const added = baru ? students.find((s) => s.id === baru) : undefined

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader
        title="Data Murid"
        actions={
          <>
            <Link
              to="/murid/arsip"
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              Arsip
            </Link>
            {students.length > 0 && <TambahMuridButton />}
          </>
        }
      />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {added && (
          <Notice>
            <span className="font-semibold">{added.name}</span> berhasil ditambahkan.
          </Notice>
        )}
        {diarsipkan && (
          <Notice>
            <span className="font-semibold">{diarsipkan}</span> sudah diarsipkan dan tidak tampil lagi di daftar
            aktif. Lihat di{' '}
            <Link to="/murid/arsip" className="font-semibold underline">
              Arsip
            </Link>
            .
          </Notice>
        )}

        {students.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-emerald-200 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Tambahkan murid pertama Anda agar bisa mulai mencatat setoran harian.
            </p>
            <TambahMuridButton className="mt-5" />
          </section>
        ) : (
          <StudentList students={students} caption={`${students.length} murid aktif`} highlightId={baru} />
        )}
      </main>
    </div>
  )
}
