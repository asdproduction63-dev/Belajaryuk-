// Kepala halaman aplikasi (gaya sama di semua halaman). Tanpa tulisan nama aplikasi.
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

type CrumbTo = '/murid' | '/murid/arsip' | '/progres'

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
    <header className="border-b border-garis bg-kartu">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 md:py-4">
        <div className="min-w-0">
          {crumb && (
            <p className="text-xs font-semibold uppercase tracking-wide text-tautan">
              <Link to={crumb.to} activeOptions={{ exact: true }} className="hover:underline">
                {crumb.label}
              </Link>{' '}
              /
            </p>
          )}
          <h1 className="truncate text-xl font-bold text-judul md:text-2xl">{title}</h1>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

/** Pesan konfirmasi hijau di atas konten (berhasil disimpan, diarsipkan, dll.). */
export function Notice({ children, tone = 'success' }: { children: ReactNode; tone?: 'success' | 'error' }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-md border-l-4 px-4 py-3 text-sm text-teks ${
        tone === 'error' ? 'border-emas bg-waspada' : 'border-biru bg-info'
      }`}
    >
      {children}
    </p>
  )
}
