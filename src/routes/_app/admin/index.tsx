// /admin — khusus admin (user.role = 'admin'): akun guru yang terkunci karena salah kata sandi
// berulang, dengan tombol "Buka kunci". Bukan admin → pesan "khusus admin" (server juga menolak 403).
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Notice, PageHeader } from '#/components/PageHeader'
import { TabAdmin } from '#/components/TabAdmin'
import { bukaKunciAkun, loadAkunTerkunci } from '#/lib/admin'
import { seo } from '#/lib/seo'
import type { AkunTerkunci } from '#/lib/admin'

export const Route = createFileRoute('/_app/admin/')({
  loader: async ({ context }) => ({ accounts: context.teacher.isAdmin ? await loadAkunTerkunci() : null }),
  head: () => ({ meta: seo({ judul: 'Admin' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Admin" varian="daftar" />,
  component: AdminPage,
})

const waktu = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB'
    : '–'

const STATUS: Record<AkunTerkunci['status'], { label: string; kelas: string }> = {
  admin: { label: 'Terkunci, butuh admin', kelas: 'bg-waspada' },
  sementara: { label: 'Terkunci sementara', kelas: 'bg-info' },
  percobaan: { label: 'Ada percobaan gagal', kelas: 'bg-permukaan' },
}

function AdminPage() {
  const { accounts } = Route.useLoaderData()
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pesan, setPesan] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  if (accounts === null) {
    return (
      <div className="min-h-screen bg-latar text-teks">
        <PageHeader title="Admin" />
        <main className="mx-auto max-w-5xl px-4 py-6">
          <Notice tone="error">Halaman ini khusus admin.</Notice>
        </main>
      </div>
    )
  }

  async function buka(a: AkunTerkunci) {
    setBusyId(a.id)
    setPesan(null)
    const r = await bukaKunciAkun(a.id)
    if (r.ok) {
      await router.invalidate()
      setPesan({ tone: 'success', text: `Kunci akun ${a.username ? '@' + a.username : a.email} sudah dibuka. Guru bisa masuk lagi.` })
    } else {
      setPesan({ tone: 'error', text: r.message })
    }
    setBusyId(null)
  }

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Akun Terkunci" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-4 md:py-6">
        <TabAdmin />
        <p className="text-sm text-redup">
          Salah kata sandi 3 kali → akun dikunci 15 menit. Salah 3 kali lagi sebelum sempat masuk → akun terkunci sampai
          dibuka di sini. Pastikan yang meminta benar pemilik akun sebelum membuka kunci.
        </p>
        {pesan && <Notice tone={pesan.tone}>{pesan.text}</Notice>}

        {accounts.length === 0 ? (
          <section className="rounded-lg border border-dashed border-garis bg-kartu px-6 py-12 text-center">
            <p className="text-lg font-semibold">Tidak ada akun yang terkunci</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-redup">Akun yang salah kata sandi berulang akan muncul di sini.</p>
          </section>
        ) : (
          <ul className="divide-y divide-garis rounded-lg border border-garis bg-kartu" aria-label="Akun terkunci">
            {accounts.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {a.name} {a.username && <span className="font-normal text-redup">@{a.username}</span>}
                  </p>
                  <p className="truncate text-sm text-redup">{a.email}</p>
                  <p className="mt-1 text-xs text-redup">
                    Salah terakhir: {waktu(a.lastFailedLoginAt)} · Kunci sementara: {a.loginLockCount}×
                    {a.status === 'sementara' && <> · terbuka otomatis {waktu(a.lockedUntil)}</>}
                    {a.status === 'percobaan' && <> · {a.failedLoginCount} salah berturut-turut</>}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[a.status].kelas}`}>{STATUS[a.status].label}</span>
                <button
                  type="button"
                  onClick={() => buka(a)}
                  disabled={busyId !== null}
                  className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-tautan ring-1 ring-garis hover:bg-permukaan disabled:opacity-60"
                >
                  {busyId === a.id ? 'Membuka…' : a.status === 'percobaan' ? 'Reset hitungan' : 'Buka kunci'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
