// /murid/arsip — daftar murid TERARSIP (archivedAt terisi) milik guru yang login,
// dengan tombol Kembalikan per murid.
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { useState } from 'react'
import { Notice, PageHeader } from '#/components/PageHeader'
import { StudentList } from '#/components/StudentList'
import { kembalikanMurid, loadArsipMurid } from '#/lib/murid'
import { seo } from '#/lib/seo'
import type { Student } from '#/lib/setoran'

export const Route = createFileRoute('/_app/murid/arsip')({
  loader: async () => ({ students: await loadArsipMurid() }),
  head: () => ({ meta: seo({ judul: 'Arsip Murid' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Arsip Murid" varian="daftar" />,
  component: ArsipMuridPage,
})

function ArsipMuridPage() {
  const { students } = Route.useLoaderData()
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [restored, setRestored] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function kembalikan(s: Student) {
    setBusyId(s.id)
    setError(null)
    setRestored(null)
    const result = await kembalikanMurid(s.id)
    if (!result.ok) {
      setError(`Gagal mengembalikan ${s.name}: ${result.message}`)
      setBusyId(null)
      return
    }
    router.clearCache() // daftar aktif & profil akan dimuat ulang saat dibuka
    await router.invalidate() // muat ulang daftar arsip ini → murid langsung hilang dari sini
    setRestored(s.name)
    setBusyId(null)
  }

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Arsip Murid" crumb={{ to: '/murid', label: 'Data Murid' }} />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        <p className="text-sm text-redup">
          Murid yang diarsipkan tidak tampil di daftar aktif maupun di Catat Setoran. Catatan dan riwayat setorannya
          tetap tersimpan.
        </p>
        {restored && (
          <Notice>
            <span className="font-semibold">{restored}</span> sudah dikembalikan ke{' '}
            <Link to="/murid" className="font-semibold underline">
              daftar aktif
            </Link>
            .
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}

        {students.length === 0 ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid yang diarsipkan</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
              Murid yang Anda arsipkan dari halaman profilnya akan muncul di sini.
            </p>
            <Link to="/murid" className="mt-5 inline-block text-sm font-semibold text-tautan hover:underline">
              <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke daftar murid
            </Link>
          </section>
        ) : (
          <StudentList
            students={students}
            caption={`${students.length} murid terarsip`}
            action={(s) => (
              <button
                type="button"
                onClick={() => kembalikan(s)}
                disabled={busyId !== null}
                className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-tautan ring-1 ring-garis hover:bg-permukaan disabled:opacity-60"
              >
                {busyId === s.id ? 'Mengembalikan…' : 'Kembalikan'}
              </button>
            )}
          />
        )}
      </main>
    </div>
  )
}
