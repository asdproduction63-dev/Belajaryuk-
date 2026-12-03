import { useMemo, useState } from 'react'
import { Ikon } from '#/components/Ikon'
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
      className="min-w-0 rounded-lg border border-garis bg-kartu p-4 md:sticky md:top-4"
      aria-label="Pilih murid"
    >
      <h2 className="langkah mb-3"><span className="langkah-no">1.</span> Pilih Murid</h2>

      <div className="relative mb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama atau level…"
          className="h-11 w-full rounded-lg border border-garis-kuat bg-kartu pl-9 pr-3 text-base focus:border-aksen md:h-auto md:py-2 md:text-sm"
          aria-label="Cari murid"
        />
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-redup">
          <Ikon nama="cari" className="h-4 w-4" />
        </span>
      </div>

      <label className="mb-3 flex items-center gap-2 text-xs text-redup">
        <input
          type="checkbox"
          checked={onlyPending}
          onChange={(e) => setOnlyPending(e.target.checked)}
          className="accent-aksen"
        />
        Hanya yang belum dicatat ({pendingCount})
      </label>

      {filtered.length === 0 ? (
        <p className="rounded-lg bg-permukaan px-3 py-6 text-center text-sm text-redup">
          {students.length === 0 ? 'Belum ada murid di akun ini.' : 'Tidak ada murid yang cocok.'}
        </p>
      ) : (
        <ul
          role="listbox"
          aria-label="Daftar murid"
          className="flex max-h-80 flex-col gap-2 overflow-y-auto md:max-h-[60vh]"
        >
          {filtered.map((s) => {
            const active = s.id === selectedId
            const done = doneIds.has(s.id)
            return (
              <li key={s.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => onSelect(s.id)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left transition ${
                    active
                      ? 'border-aksen bg-permukaan ring-2 ring-garis'
                      : 'border-garis hover:border-garis-kuat'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        active ? 'bg-aksen text-aksen-teks' : 'bg-info text-teks'
                      }`}
                    >
                      {initials(s.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-medium">{s.name}</span>
                      <span className="block text-xs text-redup">{s.level}</span>
                    </span>
                  </span>
                  {done ? (
                    <span className="shrink-0 rounded bg-info px-2 py-0.5 text-xs font-medium text-teks">
                      <Ikon nama="centang" className="mr-0.5 h-3.5 w-3.5 align-[-2px]" /> Tercatat
                    </span>
                  ) : active ? (
                    <span className="shrink-0 text-xs font-semibold text-teks">Dipilih</span>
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
