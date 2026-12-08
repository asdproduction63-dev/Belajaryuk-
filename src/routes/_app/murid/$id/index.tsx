// /murid/:id — profil murid (aktif maupun terarsip) milik guru yang login.
// Murid milik guru lain / tidak ada → halaman "Murid tidak ditemukan".
import { Link, createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { ConfirmDialog } from '#/components/ConfirmDialog'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatTanggal } from '#/components/StudentList'
import { RiwayatCatatan } from '#/components/RiwayatCatatan'
import { arsipkanMurid, kembalikanMurid, loadMurid } from '#/lib/murid'
import { seo } from '#/lib/seo'
import { loadRiwayatMurid } from '#/lib/riwayat'

interface Search {
  disimpan?: 1 // datang dari form ubah → tampilkan konfirmasi
}

export const Route = createFileRoute('/_app/murid/$id/')({
  validateSearch: (s: Record<string, unknown>): Search =>
    s.disimpan === 1 || s.disimpan === '1' ? { disimpan: 1 } : {},
  loaderDeps: ({ search }) => search,
  loader: async ({ params }) => {
    // Keduanya dicari dengan teacher_id dari sesi; milik guru lain → notFound.
    const [student, riwayat] = await Promise.all([
      loadMurid({ data: params.id }),
      loadRiwayatMurid({ data: params.id }),
    ])
    return { student, riwayat }
  },
  head: ({ loaderData }) => ({
    meta: seo({ judul: `${loaderData?.student.name ?? 'Profil Murid'}` }),
  }),
  notFoundComponent: MuridTidakDitemukan,
  pendingComponent: () => <KerangkaHalaman judul="Profil Murid" varian="profil" />,
  component: ProfilMuridPage,
})

function ProfilMuridPage() {
  const { student, riwayat } = Route.useLoaderData()
  const { disimpan } = Route.useSearch()
  const router = useRouter()
  const navigate = useNavigate()
  const archived = student.archivedAt !== null

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [restored, setRestored] = useState(false)

  async function arsipkan() {
    setBusy(true)
    setError(null)
    const result = await arsipkanMurid(student.id)
    if (!result.ok) {
      setError(result.message)
      setBusy(false)
      return
    }
    setConfirmOpen(false)
    router.clearCache() // daftar aktif/arsip yang sempat dimuat lebih dulu tidak dipakai lagi
    await navigate({ to: '/murid', search: { diarsipkan: student.name } })
  }

  async function kembalikan() {
    setBusy(true)
    setError(null)
    const result = await kembalikanMurid(student.id)
    if (!result.ok) {
      setError(result.message)
      setBusy(false)
      return
    }
    router.clearCache()
    await router.invalidate() // muat ulang profil ini → status langsung berubah
    setRestored(true)
    setBusy(false)
  }

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader
        title={student.name}
        crumb={archived ? { to: '/murid/arsip', label: 'Arsip Murid' } : { to: '/murid', label: 'Data Murid' }}
      />

      <main className="mx-auto max-w-xl space-y-4 px-4 py-4 md:py-6">
        {disimpan && <Notice>Perubahan profil berhasil disimpan.</Notice>}
        {restored && !archived && <Notice>Murid sudah dikembalikan ke daftar aktif.</Notice>}
        {error && !confirmOpen && <Notice tone="error">{error}</Notice>}
        {archived && (
          <p className="rounded-md bg-sorot px-4 py-3 text-sm text-teks">
            Murid ini diarsipkan pada {formatTanggal(student.archivedAt!)}. Ia tidak tampil di daftar aktif maupun Catat
            Setoran, tetapi semua catatannya tetap tersimpan.
          </p>
        )}

        <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
          <dl className="divide-y divide-garis">
            <Row label="Nama">{student.name}</Row>
            <Row label="Status">
              {archived ? (
                <span className="rounded bg-sorot px-2.5 py-0.5 text-sm font-semibold text-teks">
                  Terarsip
                </span>
              ) : (
                <span className="rounded bg-info px-2.5 py-0.5 text-sm font-semibold text-teks">
                  Aktif
                </span>
              )}
            </Row>
            <Row label="Level">{student.level}</Row>
            <Row label="Target belajar">{student.target}</Row>
            <Row label="Nomor telepon">
              {student.phone && (
                <a href={`tel:${student.phone.replace(/[^\d+]/g, '')}`} className="text-tautan hover:underline">
                  {student.phone}
                </a>
              )}
            </Row>
            <Row label="Catatan">
              {student.notes && <span className="whitespace-pre-line">{student.notes}</span>}
            </Row>
            <Row label="Terdaftar sejak">{formatTanggal(student.createdAt)}</Row>
          </dl>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link
            to="/murid/$id/ubah"
            params={{ id: student.id }}
            className="rounded-lg bg-aksen px-4 py-2.5 text-center font-semibold text-aksen-teks hover:bg-aksen-hover"
          >
            Ubah Profil
          </Link>
          {archived ? (
            <button
              type="button"
              onClick={kembalikan}
              disabled={busy}
              className="rounded-lg px-4 py-2.5 font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan disabled:opacity-60"
            >
              {busy ? 'Mengembalikan…' : 'Kembalikan ke Daftar Aktif'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError(null)
                setConfirmOpen(true)
              }}
              className="rounded-lg px-4 py-2.5 font-semibold text-teks ring-1 ring-emas-terang hover:bg-sorot"
            >
              Arsipkan
            </button>
          )}
          <Link
            to={archived ? '/murid/arsip' : '/murid'}
            activeOptions={{ exact: true }}
            className="rounded-lg px-4 py-2.5 text-center font-semibold text-redup ring-1 ring-garis-kuat hover:bg-permukaan sm:ml-auto"
          >
            <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke {archived ? 'arsip' : 'daftar'}
          </Link>
        </div>

        <RiwayatCatatan key={student.id} studentId={student.id} initial={riwayat} />
      </main>

      <ConfirmDialog
        open={confirmOpen}
        title={`Arsipkan ${student.name}?`}
        confirmLabel="Ya, Arsipkan"
        busy={busy}
        busyLabel="Mengarsipkan…"
        error={confirmOpen ? error : null}
        onConfirm={arsipkan}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>
          Murid ini akan dipindahkan ke <strong>Arsip</strong> dan tidak tampil lagi di daftar aktif maupun Catat
          Setoran.
        </p>
        <p>
          <strong>Catatan dan riwayat setorannya tidak akan hilang.</strong> Anda bisa mengembalikannya kapan saja dari
          halaman Arsip.
        </p>
      </ConfirmDialog>
    </div>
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

function MuridTidakDitemukan() {
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Murid tidak ditemukan" crumb={{ to: '/murid', label: 'Data Murid' }} />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-redup">Murid ini tidak ada atau bukan milik akun Anda.</p>
        <Link to="/murid" className="mt-4 inline-block font-semibold text-tautan hover:underline">
          <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke daftar murid
        </Link>
      </main>
    </div>
  )
}
