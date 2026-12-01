// Kepala halaman aplikasi (gaya sama dengan halaman Catat Setoran).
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
    <header className="border-b border-emerald-100 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 md:py-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            {crumb ? (
              <>
                <Link to={crumb.to} activeOptions={{ exact: true }} className="hover:underline">
                  {crumb.label}
                </Link>{' '}
                /
              </>
            ) : (
              'Ngaji Progress'
            )}
          </p>
          <h1 className="truncate text-lg font-bold md:text-xl">{title}</h1>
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
      className={`rounded-xl px-4 py-3 text-sm ${
        tone === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-100 text-emerald-900'
      }`}
    >
      {children}
    </p>
  )
}
