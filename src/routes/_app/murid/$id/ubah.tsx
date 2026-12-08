// /murid/:id/ubah — form ubah profil murid, terisi data saat ini.
// Pemilik tidak bisa diubah: server hanya menerima name, level, target, phone, notes
// dan mencari murid dengan penyaring guru dari sesi.
import { Link, createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { PageHeader } from '#/components/PageHeader'
import { SECONDARY_BUTTON, StudentForm, studentToForm } from '#/components/StudentForm'
import { seo } from '#/lib/seo'
import { loadMurid, ubahMurid } from '#/lib/murid'

export const Route = createFileRoute('/_app/murid/$id/ubah')({
  loader: async ({ params }) => ({ student: await loadMurid({ data: params.id }) }),
  head: ({ loaderData }) => ({
    meta: seo({ judul: `Ubah ${loaderData?.student.name ?? 'Profil'}` }),
  }),
  notFoundComponent: () => (
    <div className="min-h-screen bg-latar px-4 py-10 text-center text-teks">
      <p className="text-redup">Murid ini tidak ada atau bukan milik akun Anda.</p>
      <Link to="/murid" className="mt-4 inline-block font-semibold text-tautan hover:underline">
        <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke daftar murid
      </Link>
    </div>
  ),
  pendingComponent: () => <KerangkaHalaman judul="Ubah Profil" varian="form" />,
  component: UbahMuridPage,
})

function UbahMuridPage() {
  const { student } = Route.useLoaderData()
  const navigate = useNavigate()
  const router = useRouter()

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title={`Ubah Profil: ${student.name}`} crumb={{ to: '/murid', label: 'Data Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-4 md:py-6">
        <StudentForm
          initial={studentToForm(student)}
          submitLabel="Simpan Perubahan"
          cancel={
            <Link to="/murid/$id" params={{ id: student.id }} className={SECONDARY_BUTTON}>
              Batal
            </Link>
          }
          onSubmit={(values) => ubahMurid(student.id, values)}
          onSaved={async (saved) => {
            // Buang cache (profil/daftar yang mungkin sudah dimuat lebih dulu), lalu buka
            // profil → dimuat segar dari server, perubahan langsung terlihat tanpa reload.
            router.clearCache()
            await navigate({ to: '/murid/$id', params: { id: saved.id }, search: { disimpan: 1 } })
          }}
        />
      </main>
    </div>
  )
}
