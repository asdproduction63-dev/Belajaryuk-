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
    <section className="rounded-lg border border-garis bg-kartu">
      <p className="border-b border-garis px-4 py-3 text-sm text-redup">{caption}</p>
      <ul className="divide-y divide-garis">
        {students.map((s) => {
          const highlight = s.id === highlightId
          const meta = [s.level, s.target && `Target: ${s.target}`].filter(Boolean).join(' · ')
          return (
            <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${highlight ? 'bg-permukaan' : ''}`}>
              <Link
                to="/murid/$id"
                params={{ id: s.id }}
                className="group min-w-0 flex-1 rounded-lg outline-offset-4"
              >
                <p className="font-semibold group-hover:text-tautan group-hover:underline">
                  {s.name}
                  {highlight && (
                    <span className="ml-2 rounded bg-aksen px-2 py-0.5 align-middle text-[11px] font-semibold text-aksen-teks">
                      Baru
                    </span>
                  )}
                </p>
                {meta && <p className="truncate text-sm text-redup">{meta}</p>}
                {s.archivedAt ? (
                  <p className="text-xs text-redup">Diarsipkan {formatTanggal(s.archivedAt)}</p>
                ) : (
                  s.phone && <p className="text-sm text-redup">{s.phone}</p>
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
