// Kerangka halaman masuk/daftar/pemulihan sandi. Komponen input ada di #/components/FormField.
// Layar lebar: panel navy di kiri (logo + pola khatam diam), form di kanan di atas krem.
// Ponsel: pita navy pendek berisi logo di atas, form di bawahnya. Tanpa bayangan & gradasi.
// `hias` (halaman masuk): form muncul sekali dengan gerak pendek.
import type { ReactNode } from 'react'
import { Logo } from '#/components/Logo'
import { OrnamenIslami } from '#/components/OrnamenIslami'

export function AuthCard({
  title,
  subtitle,
  children,
  hias = false,
  bawah,
}: {
  title: string
  subtitle: string
  children: ReactNode
  hias?: boolean
  /** Isi di bawah kartu (mis. ajakan daftar). */
  bawah?: ReactNode
}) {
  return (
    <div className="min-h-dvh bg-latar text-teks lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Panel identitas */}
      <aside className="bg-punggung text-punggung-teks relative overflow-hidden lg:sticky lg:top-0 lg:h-dvh">
        <OrnamenIslami className="absolute inset-0 h-full w-full" />
        <div className="relative flex flex-col px-6 py-6 lg:h-full lg:justify-between lg:px-12 lg:py-12">
          <Logo varian="tagline" latar="gelap" className="h-12 self-start lg:h-20" />
          <div className="hidden max-w-sm lg:block">
            <p className="font-serif text-3xl leading-tight font-semibold text-balance">
              Buku setoran digital untuk guru ngaji.
            </p>
            <p className="text-punggung-redup mt-4 text-base leading-relaxed">
              Catat bacaan, hafalan, dan tajwid murid setiap hari, lalu lihat rekap pekanan dan bulanannya
              tanpa menghitung manual.
            </p>
          </div>
        </div>
      </aside>

      {/* Form */}
      <main className="flex justify-center px-5 py-8 sm:px-8 sm:py-12 lg:items-center lg:py-16">
        <div className={`w-full max-w-md ${hias ? 'muncul-kartu' : ''}`}>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-judul">{title}</h1>
          <p className="mt-2 text-base text-redup">{subtitle}</p>
          <div className="mt-6 border-t border-garis pt-6">{children}</div>
          {bawah && <div className="mt-6">{bawah}</div>}
        </div>
      </main>
    </div>
  )
}
