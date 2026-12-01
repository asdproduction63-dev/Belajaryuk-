// /rekap-bulanan — Rekap Bulanan satu murid aktif: ringkasan sebulan + tren pekanan.
// ?murid=<id> & ?bulan=<YYYY-MM> (default: murid pertama, bulan berjalan).
// Mengganti murid/bulan hanya memuat ulang data rekap (navigasi klien), bukan seluruh halaman.
import { Link, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { monthRange, shiftMonth } from '#/server/month'
import { Ikon } from '#/components/Ikon'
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
  head: () => ({ meta: [{ title: 'Rekap Bulanan' }] }),
  component: RekapBulananPage,
})

function RekapBulananPage() {
  const { students, summary, trend, notice } = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Rekap Bulanan" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {students.length === 0 || !summary || !trend ? (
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
      className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border border-garis bg-kartu p-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:items-start"
    >
      <label className="block min-w-0">
        <span className="mb-1 block text-sm font-medium text-redup">Murid</span>
        <select
          value={summary.student.id}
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

      {/* Ponsel: menu turun bawaan peramban. Nilai = YYYY-MM, sama dengan tombol desktop. */}
      <label className="block min-w-0 md:hidden">
        <span className="mb-1 block text-sm font-medium text-redup">Bulan</span>
        <select
          value={month.month}
          onChange={(e) => ke((s) => ({ ...s, bulan: e.target.value }))}
          className="h-12 w-full min-w-0 max-w-full truncate rounded-lg border border-garis-kuat bg-kartu px-3 text-base outline-none focus:border-aksen focus:ring-2 focus:ring-emas-terang/60"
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

function Isi({ summary, trend }: { summary: RingkasanBulanan; trend: TrenPekanan }) {
  const loading = useRouterState({ select: (s) => s.isLoading })
  const { student, month, averages, counts, hasData } = summary

  return (
    <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      <section className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{student.name}</h2>
            <p className="text-sm text-redup">
              {student.level || 'Level belum diisi'} · {month.label}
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
            <span className="block font-semibold">Belum ada setoran pada {month.label}.</span>
            Ringkasan dan tren pekanan akan muncul setelah ada setoran {student.name} di bulan ini.
          </p>
        ) : (
          <>
            <h3 className="mt-4 text-sm font-semibold text-redup">Nilai rata-rata sebulan</h3>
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
          </>
        )}
      </section>

      {hasData && <Tren trend={trend} />}

      <p className="px-1 text-xs text-redup">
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
    <section aria-labelledby="tren-title" className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="tren-title" className="border-l-4 border-aksen pl-2 font-semibold">
            Tren pekanan
          </h2>
          <p className="text-xs text-redup">Rata-rata nilai tiap pekan. Pekan tanpa setoran tidak ditampilkan.</p>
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
        <p className="mt-3 rounded-md bg-permukaan px-4 py-4 text-center text-sm text-redup">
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
    <li className="rounded-md border border-garis bg-permukaan p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold">
          Pekan {w.number} <span className="font-normal text-redup">· {w.inMonthLabel}</span>
        </p>
        <p className="text-xs text-redup">
          {w.sessions} setoran{w.alpha > 0 && ` (${w.alpha} alpha)`}
        </p>
      </div>
      {w.partial && <p className="text-[11px] text-redup">Pekan {w.label}; hanya tanggal di bulan ini yang dihitung.</p>}

      {w.noData ? (
        <p className="mt-2 inline-flex rounded bg-garis px-2.5 py-0.5 text-xs font-medium text-redup">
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
                  <dt className="inline-block border-b-2 text-xs font-medium text-teks" style={{ borderColor: seri.color }}>
                    {seri.label}
                  </dt>
                  <dd className="flex flex-wrap items-baseline gap-x-1.5">
                    <span className="text-lg font-bold tabular-nums">
                      {v === null ? <span className="text-redup">—</span> : formatRataRata(v)}
                    </span>
                    {d !== null && <PenandaArah selisih={d} />}
                  </dd>
                </div>
              )
            })}
          </dl>
          <p className="mt-1 text-[11px] text-redup">
            {w.comparedTo ? `Dibanding pekan ${w.comparedTo.label}` : 'Pekan bernilai pertama bulan ini — belum ada pembanding'}
          </p>
        </>
      )}
    </li>
  )
}

/** Ikon naik / turun / tetap + selisih, dengan teks untuk pembaca layar. */
function PenandaArah({ selisih }: { selisih: number }) {
  const [ikon, kata, warna] =
    selisih > 0
      ? (['naik', 'naik', 'text-teks'] as const)
      : selisih < 0
        ? (['turun', 'turun', 'text-teks'] as const)
        : (['tetap', 'tetap', 'text-redup'] as const)
  return (
    <span className={`text-xs font-semibold tabular-nums ${warna}`} title={`${kata} ${formatSelisihNilai(selisih)}`}>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        <Ikon nama={ikon} className={`h-3.5 w-3.5 ${selisih > 0 ? 'text-emas' : ''}`} /> {selisih === 0 ? '0' : formatSelisihNilai(selisih)}
      </span>
      <span className="sr-only">
        {kata}
        {selisih !== 0 && ` ${formatRataRata(Math.abs(selisih))}`}
      </span>
    </span>
  )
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

function ringkasPekan(w: TrenPekan): string {
  if (w.noData) return 'tanpa data nilai'
  return SERI_NILAI.map((s) => `${s.label} ${w.averages[s.key] === null ? 'belum diisi' : formatRataRata(w.averages[s.key]!)}`).join(
    ', ',
  )
}
