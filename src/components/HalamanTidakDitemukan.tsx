// Halaman 404 untuk alamat yang tidak ada (notFoundComponent root route). Berdiri sendiri,
// tanpa sidebar, karena bisa dibuka sebelum masuk. Bahasa visual sama dengan AuthCard:
// panel navy berornamen + isi di atas krem.
import { Link } from '@tanstack/react-router'
import { Logo } from '#/components/Logo'
import { OrnamenIslami } from '#/components/OrnamenIslami'

export function HalamanTidakDitemukan() {
  return (
    <div className="min-h-dvh bg-latar text-teks lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="bg-punggung text-punggung-teks relative overflow-hidden lg:sticky lg:top-0 lg:h-dvh">
        <OrnamenIslami className="absolute inset-0 h-full w-full" />
        <div className="relative flex flex-col px-6 py-6 lg:h-full lg:justify-between lg:px-12 lg:py-12">
          <Logo varian="tagline" latar="gelap" className="h-12 self-start lg:h-20" />
          <p
            aria-hidden="true"
            className="text-punggung-redup hidden font-serif text-[9rem] leading-none font-semibold tracking-tight lg:block"
          >
            404
          </p>
        </div>
      </aside>

      <main className="flex justify-center px-5 py-10 sm:px-8 sm:py-14 lg:items-center lg:py-16">
        <div className="w-full max-w-md">
          <p className="text-sm font-semibold tracking-wide text-redup uppercase">Galat 404</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-judul">
            Halaman tidak ditemukan
          </h1>
          <p className="mt-3 text-base leading-relaxed text-redup">
            Alamat yang Anda buka tidak ada, atau halamannya sudah dipindahkan. Periksa lagi ejaan
            alamatnya, atau kembali ke beranda untuk melanjutkan.
          </p>
          <div className="mt-6 border-t border-garis pt-6">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover"
            >
              <span aria-hidden="true">←</span>
              Kembali ke beranda
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
