// Layout semua halaman aplikasi: wajib punya sesi aktif. Tanpa sesi → dialihkan ke /masuk
// (alamat tujuan disimpan di ?redirect= supaya setelah masuk kembali ke halaman semula).
import { Link, Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { authClient } from '#/lib/auth-client'
import { getCurrentTeacher } from '#/lib/session'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => {
    const teacher = await getCurrentTeacher()
    if (!teacher) {
      throw redirect({ to: '/masuk', search: { redirect: location.href } })
    }
    return { teacher }
  },
  component: AppLayout,
})

function NavLink({ to, children }: { to: '/' | '/murid' | '/progres' | '/rekap' | '/rekap-bulanan' | '/pengaturan'; children: ReactNode }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === '/' }}
      className="whitespace-nowrap rounded-md px-1 py-1 text-center font-medium sm:px-2 text-emerald-100 hover:bg-white/10 hover:text-white"
      activeProps={{ className: 'bg-white/15 text-white', 'aria-current': 'page' }}
    >
      {children}
    </Link>
  )
}

function AppLayout() {
  const { teacher } = Route.useRouteContext()
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)

  async function keluar() {
    setLeaving(true)
    await authClient.signOut()
    await router.invalidate() // beforeLoad dijalankan ulang → dialihkan ke /masuk
    setLeaving(false)
  }

  return (
    <>
      <div className="bilah-atas border-b border-emerald-100 bg-emerald-700 text-white print:hidden">
        <nav
          aria-label="Menu utama"
          className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1.5 text-xs md:text-sm"
        >
          {/* Di bawah 640px: baris 1 = nama guru + Pengaturan + Keluar, baris 2 = lima menu berlabel pendek. */}
          <div className="order-last flex w-full justify-between gap-0.5 sm:order-none sm:w-auto sm:shrink-0 sm:justify-start sm:gap-1">
            <NavLink to="/">
              <span className="max-sm:sr-only">Catat </span>Setoran
            </NavLink>
            <NavLink to="/murid">
              <span className="max-sm:sr-only">Data </span>Murid
            </NavLink>
            <NavLink to="/progres">
              Progres<span className="max-sm:sr-only"> Murid</span>
            </NavLink>
            <NavLink to="/rekap">
              <span className="max-sm:sr-only">Rekap </span>Mingguan
            </NavLink>
            <NavLink to="/rekap-bulanan">
              <span className="max-sm:sr-only">Rekap </span>Bulanan
            </NavLink>
          </div>
          <p className="min-w-0 flex-1 truncate text-emerald-100 sm:text-right">
            {teacher.displayName ?? teacher.name}
            {teacher.username && <span> (@{teacher.username})</span>}
          </p>
          <NavLink to="/pengaturan">Pengaturan</NavLink>
          <button
            type="button"
            onClick={keluar}
            disabled={leaving}
            className="shrink-0 rounded-md px-2 py-1 font-medium text-white ring-1 ring-white/40 hover:bg-white/10 disabled:opacity-60"
          >
            {leaving ? 'Keluar…' : 'Keluar'}
          </button>
        </nav>
      </div>
      <Outlet />
    </>
  )
}
