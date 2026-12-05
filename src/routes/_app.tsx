// Layout semua halaman aplikasi: wajib punya sesi aktif. Tanpa sesi → dialihkan ke /masuk
// (alamat tujuan disimpan di ?redirect= supaya setelah masuk kembali ke halaman semula).
//
// Navigasi (hanya tampilan; rute tidak berubah):
// - Layar ≥ 768px (md): sidebar navy ("punggung buku") di kiri: logo, menu berikon, penanda aktif emas, tombol
//   ciutkan (ikon saja; pilihan disimpan di perangkat, lihat #/lib/sidebar).
// - Layar < 768px: bilah menu di bawah (Setoran, Murid, Rekap, Qur'an, Pengaturan) + bilah atas tipis
//   berisi logo & tombol Keluar. Perpindahan murni lewat CSS breakpoint, jadi ikut lebar layar
//   seketika tanpa muat ulang. Ruang di akhir halaman = tinggi bilah bawah (+ jarak aman poni).
import { Link, Outlet, createFileRoute, redirect, useRouter, useRouterState } from '@tanstack/react-router'
import { useLayoutEffect, useRef, useState } from 'react'
import { Ikon } from '#/components/Ikon'
import type { NamaIkon } from '#/components/Ikon'
import { Logo } from '#/components/Logo'
import { LatarSidebar } from '#/components/LatarSidebar'
import { authClient } from '#/lib/auth-client'
import { getCurrentTeacher } from '#/lib/session'
import { useSidebarCiut } from '#/lib/sidebar'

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

type Tujuan = '/' | '/murid' | '/progres' | '/rekap' | '/rekap-bulanan' | '/quran' | '/pengaturan' | '/admin'

const MENU: { to: Tujuan; label: string; ikon: NamaIkon }[] = [
  { to: '/', label: 'Catat Setoran', ikon: 'catat' },
  { to: '/murid', label: 'Data Murid', ikon: 'murid' },
  { to: '/progres', label: 'Progres Murid', ikon: 'progres' },
  { to: '/rekap', label: 'Rekap Pertemuan', ikon: 'mingguan' },
  { to: '/rekap-bulanan', label: 'Rekap Bulanan', ikon: 'bulanan' },
  { to: '/quran', label: "Al-Qur'an", ikon: 'mushaf' },
  { to: '/pengaturan', label: 'Pengaturan', ikon: 'pengaturan' },
]

/** Hanya untuk admin. Di ponsel, tautannya ada di halaman Pengaturan. */
const MENU_ADMIN: { to: Tujuan; label: string; ikon: NamaIkon } = { to: '/admin', label: 'Admin', ikon: 'kunci' }

/** Bilah bawah ponsel: lima menu. "Rekap" mencakup rekap pertemuan, bulanan, dan progres. */
const MENU_PONSEL: { to: Tujuan; label: string; ikon: NamaIkon; aktif: (p: string) => boolean }[] = [
  { to: '/', label: 'Setoran', ikon: 'catat', aktif: (p) => p === '/' },
  { to: '/murid', label: 'Murid', ikon: 'murid', aktif: (p) => p.startsWith('/murid') },
  { to: '/rekap', label: 'Rekap', ikon: 'rekap', aktif: (p) => p.startsWith('/rekap') || p.startsWith('/progres') },
  { to: '/quran', label: "Qur'an", ikon: 'mushaf', aktif: (p) => p.startsWith('/quran') },
  { to: '/pengaturan', label: 'Pengaturan', ikon: 'pengaturan', aktif: (p) => p.startsWith('/pengaturan') },
]

/** Menu ke-6 di bilah bawah ponsel, hanya untuk admin. */
const MENU_PONSEL_ADMIN = { to: '/admin' as Tujuan, label: 'Admin', ikon: 'kunci' as NamaIkon, aktif: (p: string) => p.startsWith('/admin') }

/** Pindah antar-rekap di ponsel (di desktop ketiganya ada di sidebar). */
const SUB_REKAP: { to: Tujuan; label: string }[] = [
  { to: '/rekap', label: 'Pertemuan' },
  { to: '/rekap-bulanan', label: 'Bulanan' },
  { to: '/progres', label: 'Progres' },
]

function AppLayout() {
  const { teacher } = Route.useRouteContext()
  const router = useRouter()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const [leaving, setLeaving] = useState(false)
  const [ciut, alihkanCiut] = useSidebarCiut()
  const nama = teacher.displayName ?? teacher.name

  async function keluar() {
    setLeaving(true)
    await authClient.signOut()
    await router.invalidate() // beforeLoad dijalankan ulang → dialihkan ke /masuk
    setLeaving(false)
  }

  const subRekap = path.startsWith('/rekap') || path.startsWith('/progres')

  // Animasi perpindahan halaman: hanya isi (<main>) yang memudar sambil naik 10px selama 200ms,
  // melambat di akhir. Dipicu saat halaman baru SELESAI dimuat (resolvedLocation), bukan saat
  // pertama kali dibuka, tidak saat hanya ?search berubah, dan tidak bila "kurangi gerak" aktif.
  // Memakai 'top' (bukan transform) agar elemen fixed di dalam isi tidak ikut bergeser.
  const isiRef = useRef<HTMLDivElement>(null)
  const pathSelesai = useRouterState({ select: (s) => s.resolvedLocation?.pathname })
  const pertama = useRef(true)
  useLayoutEffect(() => {
    if (pertama.current) {
      pertama.current = false
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = isiRef.current?.querySelector<HTMLElement>('main') ?? isiRef.current
    if (!el || typeof el.animate !== 'function') return
    const statis = getComputedStyle(el).position === 'static'
    if (statis) el.style.position = 'relative'
    const anim = el.animate(
      [
        { opacity: 0, top: '10px' },
        { opacity: 1, top: '0px' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    const pulihkan = () => {
      if (statis) el.style.position = ''
    }
    anim.onfinish = pulihkan
    anim.oncancel = pulihkan
  }, [pathSelesai])

  return (
    <>
      {/* ── Sidebar desktop ─────────────────────────────────────────────── */}
      <aside className="sidebar fixed inset-y-0 left-0 z-30 hidden w-[var(--lebar-sidebar)] flex-col isolate overflow-hidden bg-punggung text-punggung-teks md:flex print:hidden">
        <LatarSidebar />
        <div className="relative flex h-16 shrink-0 items-center border-b border-punggung-garis px-4">
          <Link to="/" aria-label="Belajar Yuk!!, ke halaman Catat Setoran" className="flex min-w-0 items-center">
            <span className="hanya-lebar">
              <Logo varian="ringkas" latar="gelap" className="h-9" />
            </span>
            <img
              src="/brand/ikon-192.png"
              width={192}
              height={192}
              alt=""
              className="hanya-ciut h-9 w-9 rounded-[22%] object-contain"
            />
          </Link>
        </div>

        <nav aria-label="Menu utama" className="relative flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {(teacher.isAdmin ? [...MENU, MENU_ADMIN] : MENU).map((m) => (
              <li key={m.to}>
                <Link
                  to={m.to}
                  activeOptions={{ exact: m.to === '/' }}
                  aria-label={m.label}
                  title={m.label}
                  className="item-sidebar relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm"
                  activeProps={{ className: 'bg-punggung-aktif font-semibold text-punggung-teks', 'aria-current': 'page' }}
                  inactiveProps={{ className: 'font-medium text-punggung-redup hover:bg-punggung-aktif hover:text-punggung-teks' }}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-emas-terang" />}
                      <Ikon nama={m.ikon} className={`h-5 w-5 ${isActive ? 'text-emas-terang' : ''}`} />
                      <span className="hanya-lebar truncate">{m.label}</span>
                    </>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="relative shrink-0 space-y-1 border-t border-punggung-garis px-3 py-3">
          <p className="hanya-lebar truncate px-3 pb-1 text-xs text-punggung-redup" title={nama}>
            <span className="block truncate text-sm font-semibold text-punggung-teks">{nama}</span>
            {teacher.username && <span>@{teacher.username}</span>}
          </p>
          <button
            type="button"
            onClick={keluar}
            disabled={leaving}
            title="Keluar"
            aria-label="Keluar"
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-punggung-redup hover:bg-punggung-aktif hover:text-punggung-teks disabled:opacity-60"
          >
            <Ikon nama="keluar" />
            <span className="hanya-lebar">{leaving ? 'Keluar…' : 'Keluar'}</span>
          </button>
          <button
            type="button"
            onClick={alihkanCiut}
            aria-pressed={ciut}
            aria-label={ciut ? 'Lebarkan menu samping' : 'Ciutkan menu samping'}
            title={ciut ? 'Lebarkan menu' : 'Ciutkan menu'}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-punggung-redup hover:bg-punggung-aktif hover:text-punggung-teks"
          >
            <Ikon nama={ciut ? 'lebarkan' : 'ciutkan'} />
            <span className="hanya-lebar">Ciutkan menu</span>
          </button>
        </div>
      </aside>

      {/* ── Bilah atas ponsel: logo + keluar ───────────────────────────── */}
      <header className="flex items-center justify-between gap-3 bg-punggung px-4 py-2.5 text-punggung-teks md:hidden print:hidden">
        <Link to="/" aria-label="Belajar Yuk!!, ke halaman Catat Setoran" className="shrink-0">
          <Logo varian="ringkas" latar="gelap" className="h-7" />
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs text-punggung-redup">{nama}</span>
          <button
            type="button"
            onClick={keluar}
            disabled={leaving}
            className="flex shrink-0 min-h-11 items-center gap-1 rounded-md border border-punggung-garis px-2.5 py-1.5 text-xs font-medium text-punggung-teks hover:bg-punggung-aktif disabled:opacity-60"
          >
            <Ikon nama="keluar" className="h-4 w-4" />
            {leaving ? 'Keluar…' : 'Keluar'}
          </button>
        </div>
      </header>

      <div ref={isiRef} className="min-h-screen pb-[var(--tinggi-bilah-bawah)] md:pl-[var(--lebar-sidebar)] print:p-0">
        {subRekap && (
          <nav aria-label="Jenis rekap" className="border-b border-garis bg-kartu px-4 md:hidden print:hidden">
            <div className="grid grid-cols-3">
              {SUB_REKAP.map((s) => (
                <Link
                  key={s.to}
                  to={s.to}
                  className="-mb-px border-b-2 px-2 py-3 text-center text-sm"
                  activeProps={{ className: 'border-emas font-semibold text-teks', 'aria-current': 'page' }}
                  inactiveProps={{ className: 'border-transparent font-medium text-redup' }}
                >
                  {s.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
        <Outlet />
      </div>

      {/* ── Bilah menu bawah ponsel ───────────────────────────────────── */}
      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-garis bg-kartu pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <ul className={`grid h-16 ${teacher.isAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {(teacher.isAdmin ? [...MENU_PONSEL, MENU_PONSEL_ADMIN] : MENU_PONSEL).map((m) => {
            const aktif = m.aktif(path)
            return (
              <li key={m.to}>
                <Link
                  to={m.to}
                  activeOptions={{ exact: true }}
                  aria-current={aktif ? 'page' : undefined}
                  className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] ${
                    aktif ? 'font-semibold text-teks' : 'font-medium text-redup'
                  }`}
                >
                  {aktif && <span aria-hidden="true" className="absolute inset-x-5 top-0 h-1 rounded-b bg-emas" />}
                  <Ikon nama={m.ikon} className={`h-6 w-6 ${aktif ? 'text-emas' : ''}`} />
                  {m.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
