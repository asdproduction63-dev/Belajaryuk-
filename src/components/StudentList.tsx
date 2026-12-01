// Daftar murid (dipakai halaman Data Murid dan Arsip). Setiap baris menuju profil murid.
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Student } from '#/lib/setoran'

export function formatTanggal(iso: string) {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function StudentList({
  students,
  caption,
  highlightId,
  action,
}: {
  students: Student[]
  caption: string
  highlightId?: string
  /** Tombol tambahan di kanan tiap baris (mis. "Kembalikan" di halaman arsip). */
  action?: (s: Student) => ReactNode
}) {
  return (
    <section className="rounded-2xl border border-emerald-100 bg-white">
      <p className="border-b border-emerald-50 px-4 py-3 text-sm text-slate-500">{caption}</p>
      <ul className="divide-y divide-emerald-50">
        {students.map((s) => {
          const highlight = s.id === highlightId
          const meta = [s.level, s.target && `Target: ${s.target}`].filter(Boolean).join(' · ')
          return (
            <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${highlight ? 'bg-emerald-50' : ''}`}>
              <Link
                to="/murid/$id"
                params={{ id: s.id }}
                className="group min-w-0 flex-1 rounded-lg outline-offset-4"
              >
                <p className="font-semibold group-hover:text-emerald-700 group-hover:underline">
                  {s.name}
                  {highlight && (
                    <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 align-middle text-[11px] font-semibold text-white">
                      Baru
                    </span>
                  )}
                </p>
                {meta && <p className="truncate text-sm text-slate-500">{meta}</p>}
                {s.archivedAt ? (
                  <p className="text-xs text-slate-400">Diarsipkan {formatTanggal(s.archivedAt)}</p>
                ) : (
                  s.phone && <p className="text-sm text-slate-500">{s.phone}</p>
                )}
              </Link>
              {action?.(s)}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
