// /rekap — Rekap Pertemuan satu murid aktif: rata-rata nilai per pertemuan, kehadiran per pertemuan,
// grafik pertemuan terakhir, dan daftar semua pertemuan (nomor berlanjut sejak setoran pertama).
// Satu tanggal = satu pertemuan (lihat #/server/meetings). ?murid=<id> (default: murid pertama).
// Mengganti murid hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { Notice, PageHeader } from '#/components/PageHeader'
import { DaftarPertemuan, GrafikPertemuan, RingkasanNilai } from '#/components/Pertemuan'
import { loadRekapPertemuan } from '#/lib/pertemuan'
import type { RekapPertemuan } from '#/lib/pertemuan'
import { seo } from '#/lib/seo'
import type { MuridPilihan } from '#/lib/rekap'

interface Search {
  murid?: string
}

/** Grafik hanya memuat pertemuan terakhir agar tetap terbaca; daftar di bawahnya memuat semuanya. */
const GRAFIK_TERAKHIR = 12

export const Route = createFileRoute('/_app/rekap')({
  validateSearch: (s: Record<string, unknown>): Search =>
    typeof s.murid === 'string' && s.murid ? { murid: s.murid } : {},
  loaderDeps: ({ search }) => ({ murid: search.murid }),
  loader: ({ deps }) => loadRekapPertemuan({ data: deps }),
  head: () => ({ meta: seo({ judul: 'Rekap Pertemuan' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Rekap Pertemuan" varian="rekap" />,
  component: RekapPage,
})

function RekapPage() {
  const { students, recap, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Rekap Pertemuan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !recap ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
              Rekap pertemuan akan tampil setelah Anda menambahkan murid dan mencatat setorannya.
            </p>
            <Link
              to="/murid"
              className="mt-5 inline-flex items-center justify-center rounded-md bg-aksen px-4 py-2.5 text-sm font-semibold text-aksen-teks hover:bg-aksen-hover"
            >
              Buka Data Murid untuk menambah murid
            </Link>
          </section>
        ) : (
          <>
            {notice && <Notice tone="error">{notice}</Notice>}
            <PilihMurid students={students} recap={recap} />
            <Rekap recap={recap} />
          </>
        )}
      </main>
    </div>
  )
}

function PilihMurid({ students, recap }: { students: MuridPilihan[]; recap: RekapPertemuan }) {
  const navigate = useNavigate({ from: '/rekap' })
  const loading = useRouterState({ select: (s) => s.isLoading })
  return (
    <section aria-label="Pilih murid" className="rounded-lg border border-garis bg-kartu p-4">
      <label className="block max-w-md">
        <span className="mb-1 block text-sm font-medium text-redup">Murid</span>
        <select
          value={recap.student.id}
          onChange={(e) => navigate({ search: { murid: e.target.value }, resetScroll: false })}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base focus:border-aksen"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.level ? ` · ${s.level}` : ''}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-redup">{loading ? 'Memuat…' : ' '}</span>
      </label>
    </section>
  )
}

function Rekap({ recap }: { recap: RekapPertemuan }) {
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { student, meetings, hasData } = recap
  const terakhir = meetings.slice(-GRAFIK_TERAKHIR)

  return (
    <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate font-serif text-xl font-semibold md:text-2xl">{student.name}</h2>
            <p className="text-sm text-redup">
              {student.level || 'Level belum diisi'} · {meetings.length} pertemuan tercatat
            </p>
          </div>
          <Link to="/progres/$id" params={{ id: student.id }} className="text-sm font-semibold text-tautan hover:underline">
            Lihat progres murid <Ikon nama="panahKanan" className="ml-1 h-4 w-4 align-[-3px]" />
          </Link>
        </div>

        {hasData ? (
          <RingkasanNilai ringkasan={recap} judulRataRata="Nilai rata-rata semua pertemuan" />
        ) : (
          <div className="mt-4 rounded-md bg-permukaan px-4 py-6 text-center text-sm text-redup">
            <p className="font-semibold text-teks">Belum ada pertemuan</p>
            <p>Setoran {student.name} yang dicatat di Catat Setoran akan muncul di sini sebagai pertemuan.</p>
            <Link to="/" className="mt-3 inline-block font-semibold text-tautan hover:underline">
              Buka Catat Setoran
            </Link>
          </div>
        )}
      </section>

      {hasData && (
        <section aria-labelledby="pertemuan-title" className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
          <h2 id="pertemuan-title" className="judul-bagian">
            Daftar pertemuan
          </h2>
          <p className="text-xs text-redup">
            Terbaru di atas. Angka kecil di samping nilai adalah selisih dari pertemuan bernilai sebelumnya.
          </p>
          <GrafikPertemuan
            meetings={terakhir}
            judul={`Grafik nilai ${terakhir.length} pertemuan terakhir ${student.name}`}
            kosong="Grafik muncul setelah ada minimal dua pertemuan yang punya nilai."
          />
          {meetings.length > GRAFIK_TERAKHIR && (
            <p className="mt-1 text-xs text-redup">Grafik menampilkan {GRAFIK_TERAKHIR} pertemuan terakhir.</p>
          )}
          <DaftarPertemuan meetings={meetings} />
        </section>
      )}

      <p className="px-1 text-xs text-redup">
        Satu tanggal dihitung satu pertemuan; bila ada beberapa setoran di tanggal yang sama, nilainya dirata-rata.
        Pertemuan alpha tidak ikut rata-rata nilai, tetapi tetap dihitung di jumlah alpha.
      </p>
    </div>
  )
}
