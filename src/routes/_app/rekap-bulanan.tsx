// /rekap-bulanan — Rekap Bulanan satu murid aktif, berbasis pertemuan: ringkasan pertemuan di bulan
// itu + daftar & grafik pertemuannya (nomor pertemuan berlanjut sejak setoran pertama murid).
// ?murid=<id> & ?bulan=<YYYY-MM> (default: murid pertama, bulan berjalan).
// Mengganti murid/bulan hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { monthRange, shiftMonth } from '#/server/month'
import { Ikon } from '#/components/Ikon'
import { Notice, PageHeader } from '#/components/PageHeader'
import { DaftarPertemuan, GrafikPertemuan, RingkasanNilai } from '#/components/Pertemuan'
import { loadRekapBulananPertemuan } from '#/lib/pertemuan'
import type { RekapPertemuanBulanan } from '#/lib/pertemuan'
import { seo } from '#/lib/seo'
import type { MuridPilihan } from '#/lib/rekap'

interface Search {
  murid?: string
  bulan?: string
}

export const Route = createFileRoute('/_app/rekap-bulanan')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.murid === 'string' && s.murid ? { murid: s.murid } : {}),
    ...(typeof s.bulan === 'string' && /^\d{4}-\d{2}$/.test(s.bulan) ? { bulan: s.bulan } : {}),
  }),
  loaderDeps: ({ search }) => ({ murid: search.murid, bulan: search.bulan }),
  loader: ({ deps }) => loadRekapBulananPertemuan({ data: deps }),
  head: () => ({ meta: seo({ judul: 'Rekap Bulanan' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Rekap Bulanan" varian="rekap" />,
  component: RekapBulananPage,
})

function RekapBulananPage() {
  const { students, recap, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Rekap Bulanan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !recap ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
              Rekap bulanan akan tampil setelah Anda menambahkan murid dan mencatat setorannya.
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
            <Pilihan students={students} summary={recap} />
            <Isi recap={recap} />
          </>
        )}
      </main>
    </div>
  )
}

/** Pemilih murid aktif + navigasi bulan sebelumnya / berikutnya. */
function Pilihan({ students, summary }: { students: MuridPilihan[]; summary: RekapPertemuanBulanan }) {
  const navigate = useNavigate({ from: '/rekap-bulanan' })
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { month, previousMonth, nextMonth } = summary
  const ke = (search: (s: Search) => Search) => navigate({ search, resetScroll: false })

  return (
    <section
      aria-label="Pilih murid dan bulan"
      className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border border-garis bg-kartu p-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:items-start"
    >
      <label className="block min-w-0">
        <span className="mb-1 block text-sm font-medium text-redup">Murid</span>
        <select
          value={summary.student.id}
          onChange={(e) => ke((s) => ({ ...s, murid: e.target.value }))}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base focus:border-aksen"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.level ? ` · ${s.level}` : ''}
            </option>
          ))}
        </select>
      </label>

      {/* Ponsel: menu turun bawaan peramban. Nilai = YYYY-MM, sama dengan tombol desktop. */}
      <label className="block min-w-0 md:hidden">
        <span className="mb-1 block text-sm font-medium text-redup">Bulan</span>
        <select
          value={month.month}
          onChange={(e) => ke((s) => ({ ...s, bulan: e.target.value }))}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base focus:border-aksen"
        >
          {opsiBulan(month.month).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-redup">{loading ? 'Memuat…' : month.isCurrent ? 'Bulan berjalan' : '\u00a0'}</span>
      </label>

      {/* Layar lebar: bentuk sebelumnya (tombol bulan sebelumnya/berikutnya). */}
      <div className="hidden md:block">
        <span className="mb-1 block text-sm font-medium text-redup">Bulan</span>
        <div className="flex h-12 items-stretch gap-2">
          <button
            type="button"
            onClick={() => ke((s) => ({ ...s, bulan: previousMonth.month }))}
            aria-label={`Bulan sebelumnya: ${previousMonth.label}`}
            title={previousMonth.label}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan"
          >
            <Ikon nama="kiri" className="h-4 w-4" />
            <span className="hidden sm:inline"> {previousMonth.label}</span>
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg bg-permukaan px-2 py-1 text-center">
            <p className="truncate font-semibold" aria-live="polite">
              {month.label}
            </p>
            <p className="text-xs text-redup">{loading ? 'Memuat…' : month.isCurrent ? 'Bulan berjalan · tanggal 1 sampai akhir bulan' : 'Tanggal 1 sampai akhir bulan'}</p>
          </div>
          <button
            type="button"
            onClick={() => nextMonth && ke((s) => ({ ...s, bulan: nextMonth.month }))}
            disabled={!nextMonth}
            aria-label={nextMonth ? `Bulan berikutnya: ${nextMonth.label}` : 'Bulan berikutnya (sudah bulan berjalan)'}
            title={nextMonth ? nextMonth.label : 'Sudah bulan berjalan'}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan disabled:cursor-not-allowed disabled:text-redup disabled:ring-garis disabled:hover:bg-transparent"
          >
            <span className="hidden sm:inline">{nextMonth ? nextMonth.label : 'Berikutnya'} </span>
            <Ikon nama="kanan" className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-1 flex justify-between gap-2 text-xs text-redup sm:hidden">
          <span className="truncate"><Ikon nama="kiri" className="h-3.5 w-3.5 align-[-2px]" /> {previousMonth.label}</span>
          {nextMonth ? <span className="truncate text-right">{nextMonth.label} <Ikon nama="kanan" className="h-3.5 w-3.5 align-[-2px]" /></span> : <span>Sudah bulan berjalan</span>}
        </div>
        {!nextMonth && <p className="mt-1 hidden text-right text-xs text-redup sm:block">Tidak bisa melewati bulan berjalan</p>}
      </div>
    </section>
  )
}

function Isi({ recap }: { recap: RekapPertemuanBulanan }) {
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { student, month, hasData, meetings } = recap

  return (
    <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate font-serif text-xl font-semibold md:text-2xl">{student.name}</h2>
            <p className="text-sm text-redup">
              {student.level || 'Level belum diisi'} · {month.label}
              {hasData && ` · Pertemuan ${meetings[0].number}${meetings.length > 1 ? `–${meetings[meetings.length - 1].number}` : ''}`}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
            <Link to="/progres/$id" params={{ id: student.id }} className="text-sm font-semibold text-tautan hover:underline">
              Lihat progres murid <Ikon nama="panahKanan" className="ml-1 h-4 w-4 align-[-3px]" />
            </Link>
            <Link
              to="/rekap-bulanan/laporan/$id"
              params={{ id: student.id }}
              search={{ bulan: month.month }}
              className="inline-flex w-full items-center justify-center rounded-md bg-aksen px-4 py-2.5 text-sm font-semibold text-aksen-teks hover:bg-aksen-hover sm:w-auto sm:py-2"
            >
              Buat laporan
            </Link>
          </div>
        </div>

        {!hasData ? (
          <p className="mt-4 rounded-md bg-permukaan px-4 py-6 text-center text-sm text-redup">
            <span className="block font-semibold">Belum ada pertemuan pada {month.label}.</span>
            Ringkasan dan daftar pertemuan akan muncul setelah ada setoran {student.name} di bulan ini.
          </p>
        ) : (
          <RingkasanNilai ringkasan={recap} judulRataRata="Nilai rata-rata pertemuan bulan ini" />
        )}
      </section>

      {hasData && (
        <section aria-labelledby="pertemuan-bulan-title" className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
          <h2 id="pertemuan-bulan-title" className="judul-bagian">
            Pertemuan bulan ini
          </h2>
          <p className="text-xs text-redup">
            Terbaru di atas. Angka kecil di samping nilai adalah selisih dari pertemuan bernilai sebelumnya.
          </p>
          <GrafikPertemuan
            meetings={meetings}
            judul={`Grafik nilai per pertemuan ${student.name}, ${month.label}`}
            kosong="Grafik muncul bila minimal dua pertemuan di bulan ini punya nilai."
          />
          <DaftarPertemuan meetings={meetings} awal={31} />
        </section>
      )}

      <p className="px-1 text-xs text-redup">
        Satu tanggal dihitung satu pertemuan; bila ada beberapa setoran di tanggal yang sama, nilainya dirata-rata.
        Nomor pertemuan berlanjut sejak setoran pertama murid. Pertemuan alpha tidak ikut rata-rata nilai, tetapi
        tetap dihitung di jumlah alpha.
      </p>
    </div>
  )
}

/**
 * Pilihan bulan untuk menu turun: jendela 24 bulan ke depan/belakang dari bulan terpilih (tidak
 * melewati bulan berjalan) + bulan berjalan selalu ada. Memilih bulan terlama menggeser jendela,
 * jadi rentang yang bisa dipilih tetap sama dengan tombol ‹ › (tanpa batas ke belakang).
 */
function opsiBulan(terpilih: string): { value: string; label: string }[] {
  const kini = monthRange().month
  let atas = shiftMonth(terpilih, 24)
  if (atas > kini) atas = kini
  const hasil: { value: string; label: string }[] = []
  const label = (m: string) => (m === kini ? `${monthRange(m).label} (bulan berjalan)` : monthRange(m).label)
  if (atas !== kini) hasil.push({ value: kini, label: label(kini) })
  for (let i = 0; i <= 48; i++) {
    const m = shiftMonth(atas, -i)
    hasil.push({ value: m, label: label(m) })
  }
  return hasil
}
