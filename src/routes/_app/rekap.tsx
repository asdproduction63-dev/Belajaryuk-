// /rekap — Rekap Mingguan satu murid aktif: rata-rata nilai, kehadiran, dan grafik nilai harian
// Senin–Minggu. ?murid=<id> & ?pekan=<YYYY-MM-DD> (default: murid pertama, pekan berjalan).
// Mengganti murid/pekan hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'
import { GrafikTigaNilai, KeteranganWarna, SERI_NILAI } from '#/components/GrafikNilai'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatRataRata, loadRekapMingguan } from '#/lib/rekap'
import type { MuridPilihan, RekapHarian, RekapMingguan } from '#/lib/rekap'
import { formatTanggalSesi } from '#/lib/riwayat'
import { shiftWeek, weekRange } from '#/server/week'

interface Search {
  murid?: string
  pekan?: string
}

export const Route = createFileRoute('/_app/rekap')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.murid === 'string' && s.murid ? { murid: s.murid } : {}),
    ...(typeof s.pekan === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.pekan) ? { pekan: s.pekan } : {}),
  }),
  loaderDeps: ({ search }) => ({ murid: search.murid, pekan: search.pekan }),
  loader: ({ deps }) => loadRekapMingguan({ data: deps }),
  head: () => ({ meta: [{ title: 'Rekap Mingguan' }] }),
  component: RekapPage,
})

function RekapPage() {
  const { students, recap, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Rekap Mingguan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !recap ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
              Rekap mingguan akan tampil setelah Anda menambahkan murid dan mencatat setorannya.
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
            <Pilihan students={students} recap={recap} />
            <Rekap recap={recap} />
          </>
        )}
      </main>
    </div>
  )
}

/** Pemilih murid aktif + navigasi pekan sebelumnya / berikutnya. */
function Pilihan({ students, recap }: { students: MuridPilihan[]; recap: RekapMingguan }) {
  const navigate = useNavigate({ from: '/rekap' })
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { week, previousWeek, nextWeek } = recap
  const ke = (search: (s: Search) => Search) => navigate({ search, resetScroll: false })

  return (
    <section
      aria-label="Pilih murid dan pekan"
      className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border border-garis bg-kartu p-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:items-start"
    >
      <label className="block min-w-0">
        <span className="mb-1 block text-sm font-medium text-redup">Murid</span>
        <select
          value={recap.student.id}
          onChange={(e) => ke((s) => ({ ...s, murid: e.target.value }))}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base outline-none focus:border-aksen focus:ring-2 focus:ring-emas-terang/60"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.level ? ` — ${s.level}` : ''}
            </option>
          ))}
        </select>
      </label>

      {/* Ponsel: menu turun bawaan peramban. Nilai = tanggal Senin, sama dengan tombol desktop. */}
      <label className="block min-w-0 md:hidden">
        <span className="mb-1 block text-sm font-medium text-redup">Pekan</span>
        <select
          value={week.start}
          onChange={(e) => ke((s) => ({ ...s, pekan: e.target.value }))}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base outline-none focus:border-aksen focus:ring-2 focus:ring-emas-terang/60"
        >
          {opsiPekan(week.start).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-redup">
          {loading ? 'Memuat…' : week.isCurrent ? 'Pekan berjalan · Senin–Minggu' : 'Senin–Minggu'}
        </span>
      </label>

      {/* Layar lebar: bentuk sebelumnya (tombol pekan sebelumnya/berikutnya). */}
      <div className="hidden md:block">
        <span className="mb-1 block text-sm font-medium text-redup">Pekan</span>
        <div className="flex h-12 items-stretch gap-2">
          <button
            type="button"
            onClick={() => ke((s) => ({ ...s, pekan: previousWeek.date }))}
            aria-label={`Pekan sebelumnya: ${previousWeek.label}`}
            title={previousWeek.label}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan"
          >
            <Ikon nama="kiri" className="h-4 w-4" />
            <span className="hidden sm:inline"> Sebelumnya</span>
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg bg-permukaan px-2 py-1 text-center">
            <p className="truncate font-semibold" aria-live="polite">
              {week.label}
            </p>
            <p className="text-xs text-redup">
              {loading ? 'Memuat…' : week.isCurrent ? 'Pekan berjalan' : 'Senin–Minggu'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => nextWeek && ke((s) => ({ ...s, pekan: nextWeek.date }))}
            disabled={!nextWeek}
            aria-label={nextWeek ? `Pekan berikutnya: ${nextWeek.label}` : 'Pekan berikutnya (sudah pekan berjalan)'}
            title={nextWeek ? nextWeek.label : 'Sudah pekan berjalan'}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan disabled:cursor-not-allowed disabled:text-redup disabled:ring-garis disabled:hover:bg-transparent"
          >
            <span className="hidden sm:inline">Berikutnya </span>
            <Ikon nama="kanan" className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-1 flex justify-between gap-2 text-xs text-redup">
          <span className="truncate"><Ikon nama="kiri" className="h-3.5 w-3.5 align-[-2px]" /> {previousWeek.label}</span>
          {nextWeek ? <span className="truncate text-right">{nextWeek.label} <Ikon nama="kanan" className="h-3.5 w-3.5 align-[-2px]" /></span> : <span>Tidak bisa melewati pekan berjalan</span>}
        </div>
      </div>
    </section>
  )
}

function Rekap({ recap }: { recap: RekapMingguan }) {
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { student, week, averages, counts, hasData, hasScores, daily } = recap

  return (
    <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{student.name}</h2>
            <p className="text-sm text-redup">
              {student.level || 'Level belum diisi'} · Pekan {week.label}
            </p>
          </div>
          <Link
            to="/progres/$id"
            params={{ id: student.id }}
            className="text-sm font-semibold text-tautan hover:underline"
          >
            Lihat progres murid <Ikon nama="panahKanan" className="ml-1 h-4 w-4 align-[-3px]" />
          </Link>
        </div>

        {!hasData && (
          <p className="mt-4 rounded-md bg-permukaan px-4 py-3 text-sm text-redup">
            <span className="font-semibold">Tidak ada data pekan ini.</span> Belum ada setoran tercatat untuk{' '}
            {student.name} pada {week.label}.
          </p>
        )}

        <h3 className="mt-4 text-sm font-semibold text-redup">Nilai rata-rata</h3>
        <dl className="mt-2 grid grid-cols-1 divide-y divide-garis sm:grid-cols-3 sm:gap-2 sm:divide-y-0 md:gap-3">
          {SERI_NILAI.map((seri) => {
            const v = averages[seri.key]
            return (
              <div
                key={seri.key}
                className="flex flex-wrap items-baseline justify-between gap-x-3 border-l-4 py-2.5 pl-3 sm:block sm:rounded-md sm:bg-permukaan sm:px-3"
                style={{ borderColor: seri.color }}
              >
                <dt className="text-sm text-redup sm:text-xs">{seri.label}</dt>
                <dd className="text-right text-2xl font-bold tabular-nums sm:text-left md:text-3xl">
                  {v === null ? <span className="text-redup">—</span> : formatRataRata(v)}
                </dd>
                {v === null && <dd className="w-full text-right text-xs leading-tight text-redup sm:text-left sm:text-[11px]">belum ada nilai</dd>}
              </div>
            )
          })}
        </dl>

        <h3 className="mt-4 text-sm font-semibold text-redup">Kehadiran</h3>
        <dl className="mt-2 grid grid-cols-1 divide-y divide-garis sm:grid-cols-4 sm:gap-2 sm:divide-y-0 md:gap-3">
          <Hitung label="Jumlah setoran" value={counts.sessions} latar="sm:bg-permukaan" penanda="border-garis-kuat" />
          <Hitung label="Hadir" value={counts.hadir} latar="sm:bg-info" penanda="border-biru-muda" />
          <Hitung label="Izin" value={counts.izin} latar="sm:bg-sorot" penanda="border-emas-terang" />
          <Hitung label="Alpha" value={counts.alpha} latar="sm:bg-waspada" penanda="border-teks" />
        </dl>
      </section>

      <section aria-labelledby="harian-title" className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="harian-title" className="border-l-4 border-aksen pl-2 font-semibold">
              Nilai harian
            </h2>
            <p className="text-xs text-redup">
              Senin sampai Minggu. Hari tanpa setoran (atau hanya alpha) tidak digambar.
            </p>
          </div>
          {hasScores && <KeteranganWarna sessions={daily} />}
        </div>
        {hasScores ? (
          <div className="mt-3">
            <GrafikTigaNilai
              posisi="tengah"
              putusDiCelah
              judul={`Grafik nilai harian ${student.name}, pekan ${week.label}`}
              ringkasan={ringkasanHarian(daily)}
              points={daily.map((d) => ({
                key: d.date,
                label: d.day,
                labelPendek: d.day.slice(0, 3),
                keterangan: `${formatTanggalSesi(d.date)} — ${keteranganHari(d)}`,
                reading: d.reading,
                memorization: d.memorization,
                tajwid: d.tajwid,
              }))}
            />
          </div>
        ) : (
          <p className="mt-3 rounded-md bg-permukaan px-4 py-6 text-center text-sm text-redup">
            {hasData
              ? 'Setoran pekan ini belum punya nilai (hanya izin/alpha), jadi grafik belum bisa ditampilkan.'
              : 'Tidak ada setoran pada pekan ini, jadi grafik belum bisa ditampilkan.'}
          </p>
        )}
        {hasData && <RincianHarian daily={daily} />}
      </section>

      <p className="px-1 text-xs text-redup">
        Rata-rata hanya menghitung sesi yang punya nilai; sesi alpha tidak ikut dirata-rata, tetapi tetap dihitung
        di jumlah alpha. Pekan dihitung Senin–Minggu (WIB).
      </p>
    </div>
  )
}

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
/** "2026-11-23" → "23 Nov" (langsung dari teks, tanpa zona waktu). */
const tanggalPendek = (iso: string) => `${Number(iso.slice(8, 10))} ${BULAN_PENDEK[Number(iso.slice(5, 7)) - 1]}`

/** Nilai per hari sebagai daftar per baris (layar sempit): angka rata kanan & lebar sama. */
function RincianHarian({ daily }: { daily: RekapHarian[] }) {
  const kolom = 'grid grid-cols-[minmax(0,1fr)_3.25rem_3.25rem_3.25rem] items-baseline gap-x-2'
  return (
    <div className="mt-4 md:hidden">
      <h3 className="text-sm font-semibold text-redup">Rincian per hari</h3>
      <div className={`${kolom} mt-2 border-b border-garis-kuat pb-1 text-xs font-semibold text-redup`} aria-hidden="true">
        <span>Hari</span>
        {SERI_NILAI.map((s) => (
          <span key={s.key} className="text-right">
            {s.label}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-garis">
        {daily.map((d) => {
          const kosong = d.reading === null && d.memorization === null && d.tajwid === null
          return (
            <li key={d.date} className={`${kolom} py-2.5`}>
              <span className="min-w-0 break-words">
                <span className="block text-sm font-medium">{d.day}</span>
                <span className="block text-xs text-redup">
                  {tanggalPendek(d.date)}
                  {kosong && ` · ${keteranganHari(d)}`}
                </span>
              </span>
              {SERI_NILAI.map((s) => (
                <span key={s.key} className="text-right text-base font-semibold tabular-nums">
                  <span className="sr-only">{s.label} </span>
                  {d[s.key] === null ? <span className="text-redup">—</span> : formatRataRata(d[s.key]!)}
                </span>
              ))}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Pilihan pekan untuk menu turun: jendela 26 pekan ke depan/belakang dari pekan terpilih (tidak
 * melewati pekan berjalan) + pekan berjalan selalu ada. Memilih pekan terlama menggeser jendela,
 * jadi rentang yang bisa dipilih tetap sama dengan tombol ‹ › (tanpa batas ke belakang).
 */
function opsiPekan(terpilih: string): { value: string; label: string }[] {
  const kini = weekRange()
  let atas = shiftWeek(terpilih, 26)
  if (atas.start > kini.start) atas = kini
  const hasil: { value: string; label: string }[] = []
  if (atas.start !== kini.start) hasil.push({ value: kini.start, label: `${kini.label} (pekan berjalan)` })
  for (let i = 0; i <= 52; i++) {
    const w = shiftWeek(atas.start, -i)
    hasil.push({ value: w.start, label: w.start === kini.start ? `${w.label} (pekan berjalan)` : w.label })
  }
  return hasil
}

/** Kotak jumlah: di ponsel baris bergaris tipis dengan penanda warna di kiri; di layar lebar kotak berwarna. */
function Hitung({ label, value, latar, penanda }: { label: string; value: number; latar: string; penanda: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 border-l-4 py-2.5 pl-3 text-teks sm:block sm:rounded-md sm:border-l-0 sm:px-3 ${penanda} ${latar}`}>
      <dt className="text-sm sm:text-xs">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function keteranganHari(d: RekapHarian): string {
  if (d.sessions === 0) return 'tidak ada setoran'
  if (d.reading === null && d.memorization === null && d.tajwid === null) {
    return d.alpha === d.sessions ? 'alpha (tidak dinilai)' : 'setoran tanpa nilai'
  }
  return SERI_NILAI.map((s) => `${s.label} ${d[s.key] === null ? 'belum diisi' : formatRataRata(d[s.key]!)}`).join(', ')
}

function ringkasanHarian(daily: RekapHarian[]): string {
  return daily.map((d) => `${d.day}: ${keteranganHari(d)}`).join('. ') + '.'
}
