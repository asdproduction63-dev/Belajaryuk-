// /rekap — Rekap Mingguan satu murid aktif: rata-rata nilai, kehadiran, dan grafik nilai harian
// Senin–Minggu. ?murid=<id> & ?pekan=<YYYY-MM-DD> (default: murid pertama, pekan berjalan).
// Mengganti murid/pekan hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { GrafikTigaNilai, KeteranganWarna, SERI_NILAI } from '#/components/GrafikNilai'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatRataRata, loadRekapMingguan } from '#/lib/rekap'
import type { MuridPilihan, RekapHarian, RekapMingguan } from '#/lib/rekap'
import { formatTanggalSesi } from '#/lib/riwayat'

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
  head: () => ({ meta: [{ title: 'Rekap Mingguan — Ngaji Progress' }] }),
  component: RekapPage,
})

function RekapPage() {
  const { students, recap, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title="Rekap Mingguan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !recap ? (
          <section className="rounded-2xl border border-dashed border-emerald-200 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Rekap mingguan akan tampil setelah Anda menambahkan murid dan mencatat setorannya.
            </p>
            <Link
              to="/murid"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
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
      className="grid gap-3 rounded-2xl border border-emerald-100 bg-white p-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:items-start"
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Murid</span>
        <select
          value={recap.student.id}
          onChange={(e) => ke((s) => ({ ...s, murid: e.target.value }))}
          className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
        >
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.level ? ` — ${s.level}` : ''}
            </option>
          ))}
        </select>
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-600">Pekan</span>
        <div className="flex h-12 items-stretch gap-2">
          <button
            type="button"
            onClick={() => ke((s) => ({ ...s, pekan: previousWeek.date }))}
            aria-label={`Pekan sebelumnya: ${previousWeek.label}`}
            title={previousWeek.label}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
          >
            ‹<span className="hidden sm:inline"> Sebelumnya</span>
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg bg-emerald-50/70 px-2 py-1 text-center">
            <p className="truncate font-semibold" aria-live="polite">
              {week.label}
            </p>
            <p className="text-xs text-slate-500">
              {loading ? 'Memuat…' : week.isCurrent ? 'Pekan berjalan' : 'Senin–Minggu'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => nextWeek && ke((s) => ({ ...s, pekan: nextWeek.date }))}
            disabled={!nextWeek}
            aria-label={nextWeek ? `Pekan berikutnya: ${nextWeek.label}` : 'Pekan berikutnya (sudah pekan berjalan)'}
            title={nextWeek ? nextWeek.label : 'Sudah pekan berjalan'}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:ring-slate-200 disabled:hover:bg-transparent"
          >
            <span className="hidden sm:inline">Berikutnya </span>›
          </button>
        </div>
        <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">‹ {previousWeek.label}</span>
          {nextWeek ? <span className="truncate text-right">{nextWeek.label} ›</span> : <span>Tidak bisa melewati pekan berjalan</span>}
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
      <section className="rounded-2xl border border-emerald-100 bg-white p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{student.name}</h2>
            <p className="text-sm text-slate-500">
              {student.level || 'Level belum diisi'} · Pekan {week.label}
            </p>
          </div>
          <Link
            to="/progres/$id"
            params={{ id: student.id }}
            className="text-sm font-semibold text-emerald-700 hover:underline"
          >
            Lihat progres murid →
          </Link>
        </div>

        {!hasData && (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <span className="font-semibold">Tidak ada data pekan ini.</span> Belum ada setoran tercatat untuk{' '}
            {student.name} pada {week.label}.
          </p>
        )}

        <h3 className="mt-4 text-sm font-semibold text-slate-600">Nilai rata-rata</h3>
        <dl className="mt-2 grid grid-cols-3 gap-2 md:gap-3">
          {SERI_NILAI.map((seri) => {
            const v = averages[seri.key]
            return (
              <div key={seri.key} className="rounded-xl border-l-4 bg-slate-50 px-3 py-2.5" style={{ borderColor: seri.color }}>
                <dt className="text-xs text-slate-500">{seri.label}</dt>
                <dd className="text-2xl font-bold tabular-nums md:text-3xl">
                  {v === null ? <span className="text-slate-300">—</span> : formatRataRata(v)}
                </dd>
                {v === null && <dd className="text-[11px] leading-tight text-slate-400">belum ada nilai</dd>}
              </div>
            )
          })}
        </dl>

        <h3 className="mt-4 text-sm font-semibold text-slate-600">Kehadiran</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 md:gap-3">
          <Hitung label="Jumlah setoran" value={counts.sessions} tone="bg-emerald-50 text-emerald-900" />
          <Hitung label="Hadir" value={counts.hadir} tone="bg-emerald-50 text-emerald-700" />
          <Hitung label="Izin" value={counts.izin} tone="bg-amber-50 text-amber-800" />
          <Hitung label="Alpha" value={counts.alpha} tone="bg-rose-50 text-rose-700" />
        </dl>
      </section>

      <section aria-labelledby="harian-title" className="rounded-2xl border border-emerald-100 bg-white p-4 md:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="harian-title" className="font-semibold">
              Nilai harian
            </h2>
            <p className="text-xs text-slate-500">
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
          <p className="mt-3 rounded-xl bg-emerald-50/70 px-4 py-6 text-center text-sm text-slate-600">
            {hasData
              ? 'Setoran pekan ini belum punya nilai (hanya izin/alpha), jadi grafik belum bisa ditampilkan.'
              : 'Tidak ada setoran pada pekan ini, jadi grafik belum bisa ditampilkan.'}
          </p>
        )}
      </section>

      <p className="px-1 text-xs text-slate-500">
        Rata-rata hanya menghitung sesi yang punya nilai; sesi alpha tidak ikut dirata-rata, tetapi tetap dihitung
        di jumlah alpha. Pekan dihitung Senin–Minggu (WIB).
      </p>
    </div>
  )
}

function Hitung({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded-xl px-3 py-2.5 ${tone}`}>
      <dt className="text-xs opacity-80">{label}</dt>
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
