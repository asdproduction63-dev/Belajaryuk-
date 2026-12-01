import { useMemo, useState } from 'react'
import type { Student } from '#/lib/setoran'

interface StudentPickerProps {
  students: Student[]
  selectedId: string | null
  doneIds: Set<string>
  onSelect: (id: string) => void
}

/** Daftar murid dengan pencarian nama/level, filter "belum dicatat", dan penanda murid terpilih. */
export function StudentPicker({ students, selectedId, doneIds, onSelect }: StudentPickerProps) {
  const [query, setQuery] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return students.filter((s) => {
      if (onlyPending && doneIds.has(s.id) && s.id !== selectedId) return false
      if (!q) return true
      return s.name.toLowerCase().includes(q) || s.level.toLowerCase().includes(q)
    })
  }, [students, query, onlyPending, doneIds, selectedId])

  const pendingCount = students.filter((s) => !doneIds.has(s.id)).length

  return (
    <section
      className="min-w-0 rounded-2xl border border-emerald-100 bg-white p-4 md:sticky md:top-4"
      aria-label="Pilih murid"
    >
      <h2 className="mb-3 text-sm font-semibold text-slate-600">1. Pilih Murid</h2>

      <div className="relative mb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama atau level…"
          className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-sm outline-none focus:border-emerald-500"
          aria-label="Cari murid"
        />
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
          ⌕
        </span>
      </div>

      <label className="mb-3 flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={onlyPending}
          onChange={(e) => setOnlyPending(e.target.checked)}
          className="accent-emerald-600"
        />
        Hanya yang belum dicatat ({pendingCount})
      </label>

      {filtered.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
          {students.length === 0 ? 'Belum ada murid di akun ini.' : 'Tidak ada murid yang cocok.'}
        </p>
      ) : (
        <ul
          role="listbox"
          aria-label="Daftar murid"
          className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:max-h-[60vh] md:px-0 md:flex-col md:overflow-y-auto md:overflow-x-visible"
        >
          {filtered.map((s) => {
            const active = s.id === selectedId
            const done = doneIds.has(s.id)
            return (
              <li key={s.id} className="shrink-0 snap-start" role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => onSelect(s.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                      : 'border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        active ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {initials(s.name)}
                    </span>
                    <span>
                      <span className="block whitespace-nowrap text-sm font-medium">{s.name}</span>
                      <span className="block text-xs text-slate-500">{s.level}</span>
                    </span>
                  </span>
                  {done ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      ✓ Tercatat
                    </span>
                  ) : active ? (
                    <span className="text-xs font-medium text-emerald-700">Dipilih</span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
