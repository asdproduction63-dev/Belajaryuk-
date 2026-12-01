// Kerangka halaman masuk/daftar/pemulihan sandi. Komponen input ada di #/components/FormField.
// Latar krem (navy di tema gelap), logo guru besar di atas form, kartu bergaris tipis tanpa
// bayangan & tanpa gradasi. `hias` (halaman masuk): ornamen islami tipis + logo muncul perlahan.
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
    <div className="relative flex min-h-dvh items-start justify-center overflow-x-hidden bg-latar px-4 py-8 text-teks sm:items-center sm:py-12">
      {hias && <OrnamenIslami />}
      <main className="relative w-full max-w-md">
        <div className={`flex justify-center ${hias ? 'logo-animasi' : ''}`}>
          <Logo varian="tagline" className="h-20 sm:h-24" />
        </div>

        <div className={`mt-6 rounded-lg border border-garis bg-kartu ${hias ? 'muncul-kartu' : ''}`}>
          <div className="border-b border-garis px-5 py-4 sm:px-6">
            <h1 className="text-2xl font-bold text-judul">{title}</h1>
            <p className="mt-1 text-sm text-redup">{subtitle}</p>
          </div>
          <div className="px-5 py-5 sm:px-6">{children}</div>
        </div>

        {bawah && <div className="mt-4">{bawah}</div>}
      </main>
    </div>
  )
}
