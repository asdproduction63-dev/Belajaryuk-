// /murid/tambah — form tambah murid. Pemilik murid ditentukan server dari sesi login.
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { PageHeader } from '#/components/PageHeader'
import { EMPTY_STUDENT_FORM, SECONDARY_BUTTON, StudentForm } from '#/components/StudentForm'
import { seo } from '#/lib/seo'
import { tambahMurid } from '#/lib/murid'

export const Route = createFileRoute('/_app/murid/tambah')({
  head: () => ({ meta: seo({ judul: 'Tambah Murid' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Tambah Murid" varian="form" />,
  component: TambahMuridPage,
})

function TambahMuridPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Tambah Murid" crumb={{ to: '/murid', label: 'Data Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-4 md:py-6">
        <StudentForm
          initial={EMPTY_STUDENT_FORM}
          submitLabel="Simpan Murid"
          cancel={
            <Link to="/murid" className={SECONDARY_BUTTON}>
              Batal
            </Link>
          }
          onSubmit={tambahMurid}
          onSaved={async (student) => {
            await navigate({ to: '/murid', search: { baru: student.id } })
          }}
        />
      </main>
    </div>
  )
}
