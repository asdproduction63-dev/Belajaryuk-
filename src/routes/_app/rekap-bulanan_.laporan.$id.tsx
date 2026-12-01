// /rekap-bulanan/laporan/:id?bulan=YYYY-MM — pratinjau laporan bulanan satu murid, siap dicetak.
// Data dari loadLaporanBulanan (getMonthlySummary + getMonthlyTrend, difilter teacher_id sesi);
// murid guru lain / tidak ada → 404. Tidak ada PDF dibuat di server, tidak ada unggahan, tidak ada
// tautan publik: guru menyimpan/membagikan lewat dialog cetak peramban (window.print).
// Gaya cetak: kelas print:* di sini + aturan @media print di src/styles.css.
import { Link, createFileRoute } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'
import type { ReactNode } from 'react'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatRataRata } from '#/lib/rekap'
import { formatSelisihNilai, loadLaporanBulanan } from '#/lib/rekap-bulanan'
import type { TrenPekan } from '#/lib/rekap-bulanan'
import { formatTanggalSesi } from '#/lib/riwayat'

const KOMPONEN = [
  { key: 'reading', label: 'Bacaan' },
  { key: 'memorization', label: 'Hafalan' },
  { key: 'tajwid', label: 'Tajwid' },
] as const

export const Route = createFileRoute('/_app/rekap-bulanan_/laporan/$id')({
  validateSearch: (s: Record<string, unknown>): { bulan?: string } =>
    typeof s.bulan === 'string' && /^\d{4}-\d{2}$/.test(s.bulan) ? { bulan: s.bulan } : {},
  loaderDeps: ({ search }) => ({ bulan: search.bulan }),
  loader: ({ params, deps }) => loadLaporanBulanan({ data: { id: params.id, bulan: deps.bulan } }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `Laporan ${loaderData.summary.student.name} — ${loaderData.summary.month.label}`
          : 'Laporan Bulanan',
      },
    ],
  }),
  notFoundComponent: LaporanTidakDitemukan,
  component: LaporanPage,
})

function KembaliKeRekap({ murid, bulan, children }: { murid?: string; bulan?: string; children: ReactNode }) {
  return (
    <Link
      to="/rekap-bulanan"
      search={{ ...(murid ? { murid } : {}), ...(bulan ? { bulan } : {}) }}
      className="inline-flex items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan"
    >
      {children}
    </Link>
  )
}

function LaporanPage() {
  const { summary, trend, teacherName, generatedOn, notice } = Route.useLoaderData()
  const { student, month, averages, counts } = summary
  const kembali = { murid: student.archived ? undefined : student.id, bulan: month.month }

  const simpan = () => {
    // Dialog cetak peramban: "Simpan sebagai PDF" / bagikan dari ponsel. Setelah ditutup, tidak ada
    // pesan apa pun — kita tidak bisa tahu apakah guru menyimpan atau membatalkan.
    if (typeof window.print === 'function') window.print()
  }

  return (
    <div className="min-h-screen bg-latar text-teks print:min-h-0 print:bg-white print:text-black">
      <div className="print:hidden">
        <PageHeader title="Pratinjau laporan" />
      </div>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:py-6 print:max-w-none print:p-0">
        {notice && (
          <div className="print:hidden">
            <Notice tone="error">{notice}</Notice>
          </div>
        )}

        {!summary.hasData ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada setoran pada {month.label}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">
              Laporan {student.name} untuk {month.label} belum bisa dibuat karena belum ada setoran yang tercatat.
            </p>
            <div className="mt-5">
              <KembaliKeRekap {...kembali}><Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke Rekap Bulanan</KembaliKeRekap>
            </div>
          </section>
        ) : (
          <>
            {/* Aksi — hanya di layar, tidak ikut tercetak */}
            <section
              aria-label="Simpan atau bagikan laporan"
              className="flex flex-col gap-3 rounded-lg border border-garis bg-kartu p-4 sm:flex-row sm:items-center sm:justify-between print:hidden"
            >
              <div className="min-w-0 sm:order-2 sm:text-right">
                <button
                  type="button"
                  onClick={simpan}
                  className="w-full rounded-md bg-aksen px-5 py-3 font-semibold text-aksen-teks hover:bg-aksen-hover sm:w-auto"
                >
                  Simpan atau bagikan
                </button>
                <p className="mt-1.5 text-xs text-redup">
                  Dialog cetak akan terbuka — pilih “Simpan sebagai PDF” agar laporan tersimpan sebagai PDF, lalu
                  bagikan file itu bila perlu.
                </p>
              </div>
              <div className="sm:order-1">
                <KembaliKeRekap {...kembali}><Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali</KembaliKeRekap>
              </div>
            </section>

            {/* Lembar laporan */}
            <article className="laporan-cetak rounded-lg border border-garis bg-kartu p-4 sm:p-6 md:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
              <header className="border-b-2 border-teks pb-3">
                <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4">
                  <h1 className="text-xl font-bold text-judul md:text-2xl">Laporan Rekap Bulanan</h1>
                  <p className="text-lg font-semibold">{month.label}</p>
                </div>
              </header>

              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 print:grid-cols-2">
                <Identitas label="Nama murid" value={student.name} tebal />
                <Identitas label="Bulan" value={month.label} tebal />
                <Identitas label="Level" value={student.level || 'Belum diisi'} />
                <Identitas label="Target" value={student.target || 'Belum diisi'} />
                <Identitas label="Guru" value={teacherName} />
              </dl>

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-redup">Nilai rata-rata sebulan</h2>
              <dl className="mt-2 grid grid-cols-3 gap-2">
                {KOMPONEN.map((k) => {
                  const v = averages[k.key]
                  return (
                    <div key={k.key} className="rounded-lg border border-garis-kuat px-3 py-2">
                      <dt className="text-xs text-redup">{k.label}</dt>
                      <dd className="text-2xl font-bold tabular-nums">{v === null ? '—' : formatRataRata(v)}</dd>
                      {v === null && <dd className="text-[11px] text-redup">belum ada nilai</dd>}
                    </div>
                  )
                })}
              </dl>

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-redup">Kehadiran</h2>
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 print:grid-cols-4">
                <Hitung label="Jumlah setoran" value={counts.sessions} />
                <Hitung label="Hadir" value={counts.hadir} />
                <Hitung label="Izin" value={counts.izin} />
                <Hitung label="Alpha" value={counts.alpha} />
              </dl>

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-redup">Tren pekanan</h2>
              <div className="mt-2">
                <table className="w-full border-collapse text-xs sm:text-sm print:text-sm">
                  <thead>
                    <tr className="border-b-2 border-teks text-left">
                      <th scope="col" className="py-2 pr-2 font-semibold sm:pr-3">
                        Pekan
                      </th>
                      <th scope="col" className="py-2 pl-1.5 text-right font-semibold sm:px-2">
                        Setoran
                      </th>
                      {KOMPONEN.map((k) => (
                        <th key={k.key} scope="col" className="py-2 pl-1.5 text-right font-semibold sm:px-2">
                          {k.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {trend.weeks.map((w) => (
                      <BarisPekan key={w.start} w={w} />
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-redup">
                <Ikon nama="naik" className="h-3.5 w-3.5 align-[-2px]" /> naik · <Ikon nama="turun" className="h-3.5 w-3.5 align-[-2px]" /> turun ·{' '}
                <Ikon nama="tetap" className="h-3.5 w-3.5 align-[-2px]" /> tetap, dibanding pekan bernilai sebelumnya di bulan yang sama. Pekan tanpa setoran
                tidak dicantumkan. Sesi alpha tidak dihitung dalam rata-rata nilai, tetapi tetap tercatat pada jumlah
                alpha. Pekan dihitung Senin–Minggu; tanda * berarti pekan melintasi pergantian bulan dan hanya
                tanggal di bulan ini yang dihitung.
              </p>

              <footer className="mt-8 border-t border-garis-kuat pt-2 text-[11px] text-redup">
                Laporan dibuat {formatTanggalSesi(generatedOn)}
              </footer>
            </article>
          </>
        )}
      </main>
    </div>
  )
}

function Identitas({ label, value, tebal }: { label: string; value: string; tebal?: boolean }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-redup">{label}</dt>
      <dd className={`min-w-0 break-words ${tebal ? 'font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}

function Hitung({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-garis-kuat px-3 py-2">
      <dt className="text-xs text-redup">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function BarisPekan({ w }: { w: TrenPekan }) {
  return (
    <tr className="break-inside-avoid border-b border-garis align-top">
      <th scope="row" className="py-2 pr-2 text-left font-normal sm:pr-3">
        <span className="font-semibold">Pekan {w.number}</span>
        <span className="block text-xs text-redup">
          {w.inMonthLabel}
          {w.partial && '*'}
        </span>
      </th>
      <td className="py-2 pl-1.5 text-right tabular-nums sm:px-2">
        {w.sessions}
        {w.alpha > 0 && <span className="block text-xs text-redup">{w.alpha} alpha</span>}
      </td>
      {w.noData ? (
        <td colSpan={3} className="py-2 pl-1.5 text-right text-xs italic text-redup sm:px-2">
          Tanpa data nilai (hanya izin/alpha atau belum dinilai)
        </td>
      ) : (
        KOMPONEN.map((k) => {
          const v = w.averages[k.key]
          const d = w.delta?.[k.key] ?? null
          return (
            <td key={k.key} className="py-2 pl-1.5 text-right tabular-nums sm:px-2">
              <span className="font-semibold">{v === null ? '—' : formatRataRata(v)}</span>
              {d !== null && <Arah selisih={d} />}
            </td>
          )
        })
      )}
    </tr>
  )
}

/** Penanda naik/turun berupa teks (tetap terbaca saat dicetak hitam-putih). */
function Arah({ selisih }: { selisih: number }) {
  const [ikon, kata, warna] =
    selisih > 0
      ? (['naik', 'naik', 'text-teks'] as const)
      : selisih < 0
        ? (['turun', 'turun', 'text-teks'] as const)
        : (['tetap', 'tetap', 'text-redup'] as const)
  return (
    <span className={`block text-xs font-semibold ${warna}`}>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        <Ikon nama={ikon} className="h-3.5 w-3.5" /> {selisih === 0 ? '0' : formatSelisihNilai(selisih)}
      </span>
      <span className="sr-only">
        {kata}
        {selisih !== 0 && ` ${formatRataRata(Math.abs(selisih))}`}
      </span>
    </span>
  )
}

function LaporanTidakDitemukan() {
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Murid tidak ditemukan" />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-redup">Murid ini tidak ada atau bukan milik akun Anda, jadi laporannya tidak bisa dibuat.</p>
        <Link to="/rekap-bulanan" className="mt-4 inline-block font-semibold text-tautan hover:underline">
          <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke Rekap Bulanan
        </Link>
      </main>
    </div>
  )
}
