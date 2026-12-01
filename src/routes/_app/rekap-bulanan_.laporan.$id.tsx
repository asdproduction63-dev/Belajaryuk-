// /rekap-bulanan/laporan/:id?bulan=YYYY-MM — pratinjau laporan bulanan satu murid, siap dicetak.
// Data dari loadLaporanBulanan (getMonthlySummary + getMonthlyTrend, difilter teacher_id sesi);
// murid guru lain / tidak ada → 404. Tidak ada PDF dibuat di server, tidak ada unggahan, tidak ada
// tautan publik: guru menyimpan/membagikan lewat dialog cetak peramban (window.print).
// Gaya cetak: kelas print:* di sini + aturan @media print di src/styles.css.
import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Notice, PageHeader } from '#/components/PageHeader'
import { formatRataRata } from '#/lib/rekap'
import { formatSelisihNilai, loadLaporanBulanan } from '#/lib/rekap-bulanan'
import type { TrenPekan } from '#/lib/rekap-bulanan'
import { formatTanggalSesi } from '#/lib/riwayat'

const APP_NAME = 'Ngaji Progress'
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
          ? `Laporan ${loaderData.summary.student.name} — ${loaderData.summary.month.label} — ${APP_NAME}`
          : `Laporan Bulanan — ${APP_NAME}`,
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
      className="inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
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
    <div className="min-h-screen bg-emerald-50/50 text-slate-800 print:min-h-0 print:bg-white print:text-black">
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
          <section className="rounded-2xl border border-dashed border-emerald-200 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada setoran pada {month.label}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Laporan {student.name} untuk {month.label} belum bisa dibuat karena belum ada setoran yang tercatat.
            </p>
            <div className="mt-5">
              <KembaliKeRekap {...kembali}>← Kembali ke Rekap Bulanan</KembaliKeRekap>
            </div>
          </section>
        ) : (
          <>
            {/* Aksi — hanya di layar, tidak ikut tercetak */}
            <section
              aria-label="Simpan atau bagikan laporan"
              className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between print:hidden"
            >
              <div className="min-w-0 sm:order-2 sm:text-right">
                <button
                  type="button"
                  onClick={simpan}
                  className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 sm:w-auto"
                >
                  Simpan atau bagikan
                </button>
                <p className="mt-1.5 text-xs text-slate-500">
                  Dialog cetak akan terbuka — pilih “Simpan sebagai PDF” agar laporan tersimpan sebagai PDF, lalu
                  bagikan file itu bila perlu.
                </p>
              </div>
              <div className="sm:order-1">
                <KembaliKeRekap {...kembali}>← Kembali</KembaliKeRekap>
              </div>
            </section>

            {/* Lembar laporan */}
            <article className="laporan-cetak rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 md:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
              <header className="border-b-2 border-slate-800 pb-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{APP_NAME}</p>
                <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4">
                  <h1 className="text-xl font-bold md:text-2xl">Laporan Rekap Bulanan</h1>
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

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-600">Nilai rata-rata sebulan</h2>
              <dl className="mt-2 grid grid-cols-3 gap-2">
                {KOMPONEN.map((k) => {
                  const v = averages[k.key]
                  return (
                    <div key={k.key} className="rounded-lg border border-slate-300 px-3 py-2">
                      <dt className="text-xs text-slate-500">{k.label}</dt>
                      <dd className="text-2xl font-bold tabular-nums">{v === null ? '—' : formatRataRata(v)}</dd>
                      {v === null && <dd className="text-[11px] text-slate-500">belum ada nilai</dd>}
                    </div>
                  )
                })}
              </dl>

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-600">Kehadiran</h2>
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 print:grid-cols-4">
                <Hitung label="Jumlah setoran" value={counts.sessions} />
                <Hitung label="Hadir" value={counts.hadir} />
                <Hitung label="Izin" value={counts.izin} />
                <Hitung label="Alpha" value={counts.alpha} />
              </dl>

              <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-600">Tren pekanan</h2>
              <div className="mt-2">
                <table className="w-full border-collapse text-xs sm:text-sm print:text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-800 text-left">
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
              <p className="mt-2 text-xs text-slate-500">
                ▲ naik · ▼ turun · = tetap, dibanding pekan bernilai sebelumnya di bulan yang sama. Pekan tanpa setoran
                tidak dicantumkan. Sesi alpha tidak dihitung dalam rata-rata nilai, tetapi tetap tercatat pada jumlah
                alpha. Pekan dihitung Senin–Minggu; tanda * berarti pekan melintasi pergantian bulan dan hanya
                tanggal di bulan ini yang dihitung.
              </p>

              <footer className="mt-8 border-t border-slate-300 pt-2 text-[11px] text-slate-500">
                Laporan dibuat {formatTanggalSesi(generatedOn)} · {APP_NAME}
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
      <dt className="w-24 shrink-0 text-slate-500">{label}</dt>
      <dd className={`min-w-0 break-words ${tebal ? 'font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}

function Hitung({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-300 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function BarisPekan({ w }: { w: TrenPekan }) {
  return (
    <tr className="break-inside-avoid border-b border-slate-200 align-top">
      <th scope="row" className="py-2 pr-2 text-left font-normal sm:pr-3">
        <span className="font-semibold">Pekan {w.number}</span>
        <span className="block text-xs text-slate-500">
          {w.inMonthLabel}
          {w.partial && '*'}
        </span>
      </th>
      <td className="py-2 pl-1.5 text-right tabular-nums sm:px-2">
        {w.sessions}
        {w.alpha > 0 && <span className="block text-xs text-slate-500">{w.alpha} alpha</span>}
      </td>
      {w.noData ? (
        <td colSpan={3} className="py-2 pl-1.5 text-right text-xs italic text-slate-500 sm:px-2">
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
    selisih > 0 ? ['▲', 'naik', 'text-emerald-700'] : selisih < 0 ? ['▼', 'turun', 'text-rose-600'] : ['=', 'tetap', 'text-slate-500']
  return (
    <span className={`block text-xs font-semibold ${warna}`}>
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

function LaporanTidakDitemukan() {
  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title="Murid tidak ditemukan" />
      <main className="mx-auto max-w-xl px-4 py-10 text-center">
        <p className="text-slate-600">Murid ini tidak ada atau bukan milik akun Anda, jadi laporannya tidak bisa dibuat.</p>
        <Link to="/rekap-bulanan" className="mt-4 inline-block font-semibold text-emerald-700 hover:underline">
          ← Kembali ke Rekap Bulanan
        </Link>
      </main>
    </div>
  )
}
