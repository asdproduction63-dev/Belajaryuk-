// /quran — daftar 114 surah (data equran.id, lihat #/lib/quran) dengan kolom cari.
// ?cari=… menyimpan kata pencarian di alamat, jadi tombol Kembali dari halaman surah
// mengembalikan hasil pencarian yang sama.
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { Ikon } from '#/components/Ikon'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { PageHeader } from '#/components/PageHeader'
import { cariSurah, muatDaftarSurah } from '#/lib/quran'
import { seo } from '#/lib/seo'
import { GagalMuatQuran } from '#/components/GagalMuatQuran'

export const Route = createFileRoute('/_app/quran/')({
  validateSearch: (s: Record<string, unknown>): { cari?: string } =>
    typeof s.cari === 'string' && s.cari !== '' ? { cari: s.cari.slice(0, 50) } : {},
  head: () => ({ meta: seo({ judul: "Al-Qur'an" }) }),
  loader: () => muatDaftarSurah(),
  staleTime: Infinity,
  pendingComponent: () => <KerangkaHalaman judul="Al-Qur'an" varian="daftar" />,
  errorComponent: ({ error, reset }) => <GagalMuatQuran judul="Al-Qur'an" error={error} reset={reset} />,
  component: DaftarSurahPage,
})

function DaftarSurahPage() {
  const daftar = Route.useLoaderData()
  const { cari = '' } = Route.useSearch()
  const navigate = useNavigate({ from: '/quran/' })
  const hasil = useMemo(() => cariSurah(daftar, cari), [daftar, cari])

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Al-Qur'an" />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        <div className="relative max-w-md">
          <Ikon nama="cari" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-redup" />
          <input
            type="search"
            aria-label="Cari surah"
            placeholder="Cari nama, arti, atau nomor surah"
            autoComplete="off"
            spellCheck={false}
            value={cari}
            onChange={(e) =>
              navigate({ search: e.target.value ? { cari: e.target.value } : {}, replace: true, resetScroll: false })
            }
            className="h-11 w-full rounded-lg border border-garis-kuat bg-kartu pl-9 pr-3 text-base focus:border-aksen md:h-10 md:text-sm"
          />
        </div>

        <p className="text-sm text-redup" aria-live="polite">
          {cari ? `${hasil.length} surah cocok dengan "${cari}"` : `${daftar.length} surah`}
        </p>

        {hasil.length === 0 ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="font-semibold">Surah tidak ditemukan</p>
            <p className="mt-1 text-sm text-redup">Coba ejaan lain, artinya (mis. "sapi betina"), atau nomornya.</p>
          </section>
        ) : (
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-garis bg-garis sm:grid-cols-2 lg:grid-cols-3">
            {hasil.map((s) => (
              <li key={s.nomor} className="bg-kartu">
                <Link
                  to="/quran/$nomor"
                  params={{ nomor: String(s.nomor) }}
                  className="flex h-full items-center gap-3 px-4 py-3 hover:bg-permukaan"
                >
                  <span className="angka w-8 shrink-0 text-right font-serif text-lg text-redup">{s.nomor}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.namaLatin}</span>
                    <span className="block truncate text-xs text-redup">
                      {s.arti} · {s.tempatTurun} · {s.jumlahAyat} ayat
                    </span>
                  </span>
                  <span lang="ar" dir="rtl" className="shrink-0 font-arab text-2xl leading-none text-judul">
                    {s.nama}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <p className="pt-2 text-xs text-redup">
          Teks, terjemahan, dan audio dari{' '}
          <a href="https://equran.id" target="_blank" rel="noreferrer" className="text-tautan hover:underline">
            equran.id
          </a>
          .
        </p>
      </main>
    </div>
  )
}
