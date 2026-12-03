// Kepala halaman aplikasi (gaya sama di semua halaman). Tanpa tulisan nama aplikasi.
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Ikon } from '#/components/Ikon'

type CrumbTo = '/murid' | '/murid/arsip' | '/progres' | '/quran'

export function PageHeader({
  title,
  crumb,
  actions,
}: {
  title: string
  /** Tautan induk di atas judul, mis. "Data Murid /". */
  crumb?: { to: CrumbTo; label: string }
  actions?: ReactNode
}) {
  return (
    <header className="bg-latar">
      <div className="garis-ganda mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 pb-4 pt-4 md:pb-5 md:pt-8">
        <div className="min-w-0">
          {crumb && (
            <p className="mb-1 text-sm">
              <Link
                to={crumb.to}
                activeOptions={{ exact: true }}
                className="-ml-1 inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-medium text-redup hover:bg-permukaan hover:text-teks"
              >
                <Ikon nama="kiri" className="h-4 w-4" />
                {crumb.label}
              </Link>
            </p>
          )}
          <h1 className="truncate font-serif text-2xl font-semibold tracking-tight text-judul md:text-[2rem] md:leading-tight">
            {title}
          </h1>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

/** Pesan konfirmasi hijau di atas konten (berhasil disimpan, diarsipkan, dll.). */
export function Notice({ children, tone = 'success' }: { children: ReactNode; tone?: 'success' | 'error' }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`pesan ${tone === 'error' ? 'bg-waspada' : 'bg-info'}`}>
      <Ikon nama={tone === 'error' ? 'peringatan' : 'centang'} className="mt-px h-4 w-4" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}
