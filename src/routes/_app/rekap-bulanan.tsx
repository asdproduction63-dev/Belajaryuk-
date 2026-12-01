// /rekap-bulanan — Rekap Bulanan satu murid aktif: ringkasan sebulan + tren pekanan.
// ?murid=<id> & ?bulan=<YYYY-MM> (default: murid pertama, bulan berjalan).
// Mengganti murid/bulan hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { GrafikTigaNilai, KeteranganWarna, SERI_NILAI } from '#/components/GrafikNilai'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatRataRata } from '#/lib/rekap'
import type { MuridPilihan } from '#/lib/rekap'
import { formatSelisihNilai, loadRekapBulanan } from '#/lib/rekap-bulanan'
import type { RingkasanBulanan, TrenPekan, TrenPekanan } from '#/lib/rekap-bulanan'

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
  loader: ({ deps }) => loadRekapBulanan({ data: deps }),
  head: () => ({ meta: [{ title: 'Rekap Bulanan — Ngaji Progress' }] }),
  component: RekapBulananPage,
})

function RekapBulananPage() {
  const { students, summary, trend, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title="Rekap Bulanan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !summary || !trend ? (
          <section className="rounded-2xl border border-dashed border-emerald-200 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Rekap bulanan akan tampil setelah Anda menambahkan murid dan mencatat setorannya.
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
            <Pilihan students={students} summary={summary} />
            <Isi summary={summary} trend={trend} />
          </>
        )}
      </main>
    </div>
  )
}

/** Pemilih murid aktif + navigasi bulan sebelumnya / berikutnya. */
function Pilihan({ students, summary }: { students: MuridPilihan[]; summary: RingkasanBulanan }) {
  const navigate = useNavigate({ from: '/rekap-bulanan' })
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { month, previousMonth, nextMonth } = summary
  const ke = (search: (s: Search) => Search) => navigate({ search, resetScroll: false })

  return (
    <section
      aria-label="Pilih murid dan bulan"
      className="grid gap-3 rounded-2xl border border-emerald-100 bg-white p-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:items-start"
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Murid</span>
        <select
          value={summary.student.id}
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
        <span className="mb-1 block text-sm font-medium text-slate-600">Bulan</span>
        <div className="flex h-12 items-stretch gap-2">
          <button
            type="button"
            onClick={() => ke((s) => ({ ...s, bulan: previousMonth.month }))}
            aria-label={`Bulan sebelumnya: ${previousMonth.label}`}
            title={previousMonth.label}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
          >
            ‹<span className="hidden sm:inline"> {previousMonth.label}</span>
          </button>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg bg-emerald-50/70 px-2 py-1 text-center">
            <p className="truncate font-semibold" aria-live="polite">
              {month.label}
            </p>
            <p className="text-xs text-slate-500">{loading ? 'Memuat…' : month.isCurrent ? 'Bulan berjalan' : ' '}</p>
          </div>
          <button
            type="button"
            onClick={() => nextMonth && ke((s) => ({ ...s, bulan: nextMonth.month }))}
            disabled={!nextMonth}
            aria-label={nextMonth ? `Bulan berikutnya: ${nextMonth.label}` : 'Bulan berikutnya (sudah bulan berjalan)'}
            title={nextMonth ? nextMonth.label : 'Sudah bulan berjalan'}
            className="shrink-0 rounded-lg px-3 py-2 font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:ring-slate-200 disabled:hover:bg-transparent"
          >
            <span className="hidden sm:inline">{nextMonth ? nextMonth.label : 'Berikutnya'} </span>›
          </button>
        </div>
        <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500 sm:hidden">
          <span className="truncate">‹ {previousMonth.label}</span>
          {nextMonth ? <span className="truncate text-right">{nextMonth.label} ›</span> : <span>Sudah bulan berjalan</span>}
        </div>
        {!nextMonth && <p className="mt-1 hidden text-right text-xs text-slate-500 sm:block">Tidak bisa melewati bulan berjalan</p>}
      </div>
    </section>
  )
}

function Isi({ summary, trend }: { summary: RingkasanBulanan; trend: TrenPekanan }) {
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { student, month, averages, counts, hasData } = summary

  return (
    <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <section className="rounded-2xl border border-emerald-100 bg-white p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{student.name}</h2>
            <p className="text-sm text-slate-500">
              {student.level || 'Level belum diisi'} · {month.label}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link to="/progres/$id" params={{ id: student.id }} className="text-sm font-semibold text-emerald-700 hover:underline">
              Lihat progres murid →
            </Link>
            <Link
              to="/rekap-bulanan/laporan/$id"
              params={{ id: student.id }}
              search={{ bulan: month.month }}
              className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Buat laporan
            </Link>
          </div>
        </div>

        {!hasData ? (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
            <span className="block font-semibold">Belum ada setoran pada {month.label}.</span>
            Ringkasan dan tren pekanan akan muncul setelah ada setoran {student.name} di bulan ini.
          </p>
        ) : (
          <>
            <h3 className="mt-4 text-sm font-semibold text-slate-600">Nilai rata-rata sebulan</h3>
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
          </>
        )}
      </section>

      {hasData && <Tren trend={trend} />}

      <p className="px-1 text-xs text-slate-500">
        Rata-rata hanya menghitung sesi yang punya nilai; sesi alpha tidak ikut dirata-rata, tetapi tetap dihitung di
        jumlah alpha. Pekan dihitung Senin–Minggu (WIB); untuk pekan yang melintasi pergantian bulan, hanya setoran
        bertanggal di bulan ini yang dihitung.
      </p>
    </div>
  )
}

function Tren({ trend }: { trend: TrenPekanan }) {
  const { weeks, student, month } = trend
  const bernilai = weeks.filter((w) => !w.noData)

  return (
    <section aria-labelledby="tren-title" className="rounded-2xl border border-emerald-100 bg-white p-4 md:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="tren-title" className="font-semibold">
            Tren pekanan
          </h2>
          <p className="text-xs text-slate-500">Rata-rata nilai tiap pekan. Pekan tanpa setoran tidak ditampilkan.</p>
        </div>
        {bernilai.length >= 2 && <KeteranganWarna sessions={weeks.map((w) => w.averages)} />}
      </div>

      {bernilai.length >= 2 ? (
        <div className="mt-3">
          <GrafikTigaNilai
            posisi="tengah"
            putusDiCelah
            judul={`Grafik tren rata-rata nilai per pekan ${student.name}, ${month.label}`}
            ringkasan={weeks.map((w) => `Pekan ${w.number} (${w.inMonthLabel}): ${ringkasPekan(w)}`).join('. ') + '.'}
            points={weeks.map((w) => ({
              key: w.start,
              label: `Pekan ${w.number}`,
              labelPendek: `P${w.number}`,
              keterangan: `Pekan ${w.number}, ${w.inMonthLabel} — ${ringkasPekan(w)}`,
              reading: w.averages.reading,
              memorization: w.averages.memorization,
              tajwid: w.averages.tajwid,
            }))}
          />
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-emerald-50/70 px-4 py-4 text-center text-sm text-slate-600">
          Grafik tren muncul bila minimal dua pekan di bulan ini punya nilai.
        </p>
      )}

      <ol className="mt-4 space-y-2">
        {weeks.map((w) => (
          <ItemPekan key={w.start} w={w} />
        ))}
      </ol>
    </section>
  )
}

function ItemPekan({ w }: { w: TrenPekan }) {
  return (
    <li className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold">
          Pekan {w.number} <span className="font-normal text-slate-500">· {w.inMonthLabel}</span>
        </p>
        <p className="text-xs text-slate-500">
          {w.sessions} setoran{w.alpha > 0 && ` (${w.alpha} alpha)`}
        </p>
      </div>
      {w.partial && <p className="text-[11px] text-slate-400">Pekan {w.label}; hanya tanggal di bulan ini yang dihitung.</p>}

      {w.noData ? (
        <p className="mt-2 inline-flex rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-medium text-slate-600">
          Tanpa data nilai — setoran pekan ini hanya izin/alpha atau belum dinilai
        </p>
      ) : (
        <>
          <dl className="mt-2 grid grid-cols-3 gap-2">
            {SERI_NILAI.map((seri) => {
              const v = w.averages[seri.key]
              const d = w.delta?.[seri.key] ?? null
              return (
                <div key={seri.key} className="min-w-0">
                  <dt className="text-xs font-medium" style={{ color: seri.color }}>
                    {seri.label}
                  </dt>
                  <dd className="flex flex-wrap items-baseline gap-x-1.5">
                    <span className="text-lg font-bold tabular-nums">
                      {v === null ? <span className="text-slate-300">—</span> : formatRataRata(v)}
                    </span>
                    {d !== null && <PenandaArah selisih={d} />}
                  </dd>
                </div>
              )
            })}
          </dl>
          <p className="mt-1 text-[11px] text-slate-400">
            {w.comparedTo ? `Dibanding pekan ${w.comparedTo.label}` : 'Pekan bernilai pertama bulan ini — belum ada pembanding'}
          </p>
        </>
      )}
    </li>
  )
}

/** ▲ naik (hijau) · ▼ turun (merah) · = tetap (abu-abu), dengan teks untuk pembaca layar. */
function PenandaArah({ selisih }: { selisih: number }) {
  const [ikon, kata, warna] =
    selisih > 0 ? ['▲', 'naik', 'text-emerald-700'] : selisih < 0 ? ['▼', 'turun', 'text-rose-600'] : ['=', 'tetap', 'text-slate-500']
  return (
    <span className={`text-xs font-semibold tabular-nums ${warna}`} title={`${kata} ${formatSelisihNilai(selisih)}`}>
      <span aria-hidden="true">
        {ikon} {selisih === 0 ? '0' : formatSelisihNilai(selisih)}
      </span>
      <span className="sr-only">
        {kata}
        {selisih !== 0 && ` ${formatRataRata(Math.abs(selisih))}`}
      </span>
    </span>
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

function ringkasPekan(w: TrenPekan): string {
  if (w.noData) return 'tanpa data nilai'
  return SERI_NILAI.map((s) => `${s.label} ${w.averages[s.key] === null ? 'belum diisi' : formatRataRata(w.averages[s.key]!)}`).join(
    ', ',
  )
}
