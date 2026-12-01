// /progres — Progres Murid: semua murid AKTIF milik guru yang login beserta status perkembangan.
// Sorotan di atas: murid berstatus perlu_perhatian + alasan singkat.
// ?perhatian=1 → hanya perlu perhatian; ?urut=za → nama Z–A (default A–Z).
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { PageHeader } from '#/components/PageHeader'
import { StatusBadge } from '#/components/StatusBadge'
import { formatSelisih, loadProgres } from '#/lib/progres'
import type { StudentProgress } from '#/lib/progres'

interface Search {
  perhatian?: 1
  urut?: 'za'
}

export const Route = createFileRoute('/_app/progres/')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s.perhatian === 1 || s.perhatian === '1' ? { perhatian: 1 as const } : {}),
    ...(s.urut === 'za' ? { urut: 'za' as const } : {}),
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    loadProgres({ data: { sort: deps.urut === 'za' ? 'name_desc' : 'name_asc', onlyAttention: deps.perhatian === 1 } }),
  head: () => ({ meta: [{ title: 'Progres Murid — Ngaji Progress' }] }),
  component: ProgresPage,
})

function ProgresPage() {
  const { students, highlights, totalActive } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/progres/' })
  const onlyAttention = search.perhatian === 1

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <PageHeader title="Progres Murid" />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        {totalActive === 0 ? (
          <section className="rounded-2xl border border-dashed border-emerald-200 bg-white px-6 py-12 text-center">
            <p className="text-lg font-semibold">Belum ada murid aktif</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Progres akan tampil di sini setelah Anda menambahkan murid dan mencatat setorannya.
            </p>
            <Link
              to="/murid"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Buka Data Murid untuk menambah murid
            </Link>
          </section>
        ) : (
          <>
            <Sorotan highlights={highlights} />

            <section className="rounded-2xl border border-emerald-100 bg-white">
              <div className="flex flex-col gap-3 border-b border-emerald-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold">
                  Semua murid aktif <span className="font-normal text-slate-500">({totalActive})</span>
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={onlyAttention}
                      onChange={(e) =>
                        navigate({ search: (s) => ({ ...s, perhatian: e.target.checked ? 1 : undefined }) })
                      }
                      className="size-4 accent-emerald-600"
                    />
                    Hanya perlu perhatian
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <span className="text-slate-500">Urutkan</span>
                    <select
                      value={search.urut === 'za' ? 'za' : 'az'}
                      onChange={(e) =>
                        navigate({ search: (s) => ({ ...s, urut: e.target.value === 'za' ? 'za' : undefined }) })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    >
                      <option value="az">Nama A–Z</option>
                      <option value="za">Nama Z–A</option>
                    </select>
                  </label>
                </div>
              </div>

              {students.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  <p>Tidak ada murid yang perlu perhatian saat ini.</p>
                  <Link
                    to="/progres"
                    search={(s) => ({ ...s, perhatian: undefined })}
                    className="mt-2 inline-block font-semibold text-emerald-700 hover:underline"
                  >
                    Tampilkan semua murid
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-emerald-50">
                  {students.map((s) => (
                    <li key={s.id}>
                      <ProgresRow student={s} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <p className="px-1 text-xs text-slate-500">
              Status membandingkan nilai sesi terakhir dengan sesi sebelumnya (rata-rata nilai bacaan, hafalan, dan
              tajwid; sesi alpha tidak dihitung). Naik 5 poin atau lebih = Maju, turun 5 poin atau lebih = Perlu
              perhatian.
            </p>
          </>
        )}
      </main>
    </div>
  )
}

function Sorotan({ highlights }: { highlights: StudentProgress[] }) {
  if (highlights.length === 0) {
    return (
      <section
        aria-label="Sorotan"
        className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-100/70 px-4 py-4 text-emerald-900"
      >
        <span aria-hidden="true" className="text-2xl leading-none">
          🌱
        </span>
        <div>
          <p className="font-semibold">Alhamdulillah, semua murid dalam kondisi baik</p>
          <p className="text-sm">Tidak ada murid yang nilainya menurun dibanding sesi sebelumnya.</p>
        </div>
      </section>
    )
  }
  return (
    <section aria-labelledby="sorotan-title" className="rounded-2xl border border-rose-200 bg-rose-50">
      <h2 id="sorotan-title" className="px-4 pt-4 font-semibold text-rose-900">
        Perlu perhatian ({highlights.length})
      </h2>
      <p className="px-4 text-sm text-rose-800">Nilai murid berikut menurun di sesi terakhir.</p>
      <ul className="mt-3 divide-y divide-rose-100 border-t border-rose-100">
        {highlights.map((s) => (
          <li key={s.id}>
            <Link
              to="/progres/$id"
              params={{ id: s.id }}
              className="group flex items-center gap-3 px-4 py-3 hover:bg-rose-100/60"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold group-hover:underline">{s.name}</p>
                <p className="text-sm text-rose-800">{s.progress.reason}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-lg font-bold leading-none text-rose-900">{s.progress.lastScore}</p>
                <p className="text-xs text-rose-700">{formatSelisih(s.progress.delta)} poin</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ProgresRow({ student: s }: { student: StudentProgress }) {
  const p = s.progress
  return (
    <Link
      to="/progres/$id"
      params={{ id: s.id }}
      className="group flex items-center gap-3 px-4 py-3 hover:bg-emerald-50/60"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold group-hover:text-emerald-700 group-hover:underline">{s.name}</p>
        <p className="truncate text-sm text-slate-500">{s.level || 'Level belum diisi'}</p>
        <StatusBadge status={p.status} className="mt-1 sm:hidden" />
      </div>
      <div className="w-20 shrink-0 text-right">
        <p className="text-xs text-slate-500">Nilai terakhir</p>
        <p className="text-lg font-bold leading-tight">{p.lastScore ?? '—'}</p>
        {p.delta !== null && <p className="text-xs text-slate-500">{formatSelisih(p.delta)} poin</p>}
      </div>
      <div className="hidden w-[8.5rem] shrink-0 text-right sm:block">
        <StatusBadge status={p.status} />
      </div>
    </Link>
  )
}
