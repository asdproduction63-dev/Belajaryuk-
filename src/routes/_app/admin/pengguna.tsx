// /admin/pengguna — khusus admin: berapa akun yang memakai aplikasi, seberapa aktif, dan daftar akunnya.
// Akun uji otomatis (username "qa_…") tidak ikut dihitung dan disembunyikan dari daftar secara bawaan.
import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { Ikon } from '#/components/Ikon'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Notice, PageHeader } from '#/components/PageHeader'
import { TabAdmin } from '#/components/TabAdmin'
import { tampilIdAnggota } from '#/lib/id-anggota'
import { loadRingkasanPengguna } from '#/lib/admin'
import { seo } from '#/lib/seo'
import type { AkunPengguna } from '#/lib/admin'

export const Route = createFileRoute('/_app/admin/pengguna')({
  loader: async ({ context }) => ({ data: context.teacher.isAdmin ? await loadRingkasanPengguna() : null }),
  head: () => ({ meta: seo({ judul: 'Pengguna · Admin' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Pengguna" varian="daftar" />,
  component: PenggunaPage,
})

const tanggal = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '–'

function Statistik({ angka, label, ket }: { angka: number; label: string; ket?: string }) {
  return (
    <div className="rounded-lg border border-garis bg-kartu px-4 py-3">
      <p className="font-serif text-3xl font-semibold text-judul tabular-nums">{angka.toLocaleString('id-ID')}</p>
      <p className="text-sm font-medium">{label}</p>
      {ket && <p className="text-xs text-redup">{ket}</p>}
    </div>
  )
}

function PenggunaPage() {
  const { data } = Route.useLoaderData()
  const [cari, setCari] = useState('')
  const [tampilUji, setTampilUji] = useState(false)

  const daftar = useMemo(() => {
    if (!data) return []
    const q = cari.trim().toLowerCase()
    return data.akun.filter(
      (a) =>
        (tampilUji || !a.akunUji) &&
        (q === '' || [a.username ?? '', a.name, a.email, a.memberId ?? '', tampilIdAnggota(a.memberId ?? '')].some((v) => v.toLowerCase().includes(q))),
    )
  }, [data, cari, tampilUji])

  if (!data) {
    return (
      <div className="min-h-screen bg-latar text-teks">
        <PageHeader title="Admin" />
        <main className="mx-auto max-w-5xl px-4 py-6">
          <Notice tone="error">Halaman ini khusus admin.</Notice>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Pengguna" />
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-4 md:py-6">
        <TabAdmin />

        <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Statistik angka={data.totalAkun} label="Total akun guru" ket={data.admin ? `${data.admin} di antaranya admin` : undefined} />
          <Statistik angka={data.aktif7Hari} label="Aktif 7 hari terakhir" ket="Masuk atau mencatat setoran" />
          <Statistik angka={data.aktif30Hari} label="Aktif 30 hari terakhir" />
          <Statistik angka={data.baruBulanIni} label="Daftar bulan ini" />
          <Statistik angka={data.totalMuridAktif} label="Murid aktif" ket="Semua guru" />
          <Statistik angka={data.totalSetoran} label="Setoran tercatat" ket="Semua guru" />
        </section>

        {data.akunUji > 0 && (
          <p className="text-xs text-redup">
            {data.akunUji} akun uji otomatis (username diawali "qa_") tidak ikut dihitung.
          </p>
        )}

        <section aria-labelledby="daftar-akun" className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="daftar-akun" className="font-serif text-lg font-semibold text-judul">
              Daftar akun <span className="text-sm font-normal text-redup">({daftar.length})</span>
            </h2>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="relative block">
                <span className="sr-only">Cari akun</span>
                <Ikon nama="cari" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-redup" />
                <input
                  type="search"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari nama, ID, username, email"
                  className="w-full rounded-lg border border-garis-kuat bg-kartu py-2 pl-9 pr-3 text-sm sm:w-64"
                />
              </label>
              {data.akunUji > 0 && (
                <label className="flex items-center gap-2 text-sm text-redup">
                  <input type="checkbox" checked={tampilUji} onChange={(e) => setTampilUji(e.target.checked)} />
                  Tampilkan akun uji
                </label>
              )}
            </div>
          </div>

          {daftar.length === 0 ? (
            <p className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-10 text-center text-sm text-redup">
              Tidak ada akun yang cocok.
            </p>
          ) : (
            <ul className="divide-y divide-garis rounded-lg border border-garis bg-kartu" aria-label="Akun guru">
              {daftar.map((a) => (
                <BarisAkun key={a.id} a={a} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

function BarisAkun({ a }: { a: AkunPengguna }) {
  return (
    <li className="grid gap-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
          <span className="truncate">{a.name}</span>
          {a.username && <span className="font-normal text-redup">@{a.username}</span>}
          {a.role === 'admin' && <span className="rounded-full bg-info px-2 py-0.5 text-xs font-semibold">Admin</span>}
          {a.terkunci && <span className="rounded-full bg-waspada px-2 py-0.5 text-xs font-semibold">Terkunci</span>}
          {a.akunUji && <span className="rounded-full bg-permukaan px-2 py-0.5 text-xs font-medium text-redup">Akun uji</span>}
        </p>
        <p className="truncate text-sm text-redup">{a.email}</p>
        <p className="mt-0.5 text-xs text-redup">
          {a.memberId && <>ID {tampilIdAnggota(a.memberId)} · </>}Daftar {tanggal(a.terdaftar)} · Terakhir masuk {tanggal(a.terakhirMasuk)}
        </p>
      </div>
      <dl className="flex gap-5 text-sm md:text-right">
        <div>
          <dt className="text-xs text-redup">Murid aktif</dt>
          <dd className="font-semibold tabular-nums">{a.muridAktif}</dd>
        </div>
        <div>
          <dt className="text-xs text-redup">Setoran</dt>
          <dd className="font-semibold tabular-nums">{a.jumlahSetoran}</dd>
        </div>
        <div>
          <dt className="text-xs text-redup">Setoran terakhir</dt>
          <dd className="font-semibold">{tanggal(a.setoranTerakhir)}</dd>
        </div>
      </dl>
    </li>
  )
}
