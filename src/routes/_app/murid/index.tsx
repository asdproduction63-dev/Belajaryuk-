// /murid — Data Murid: daftar murid AKTIF (archivedAt kosong) milik guru yang login.
import { Link, createFileRoute } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Notice, PageHeader } from '#/components/PageHeader'
import { StudentList } from '#/components/StudentList'
import { seo } from '#/lib/seo'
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
  head: () => ({ meta: seo({ judul: 'Data Murid' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Data Murid" varian="daftar" />,
  component: DaftarMuridPage,
})

function TambahMuridButton({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/murid/tambah"
      className={`inline-flex items-center justify-center gap-1 rounded-md bg-aksen px-4 py-2.5 text-sm font-semibold text-aksen-teks transition hover:bg-aksen-hover ${className}`}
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
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader
        title="Data Murid"
        actions={
          <>
            <Link
              to="/murid/arsip"
              className="rounded-md px-3 py-2.5 text-sm font-semibold text-tautan ring-1 ring-garis hover:bg-permukaan"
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
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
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
