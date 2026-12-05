// Tab pindah antar-halaman admin (Pengguna / Akun Terkunci).
import { Link } from '@tanstack/react-router'

export function TabAdmin() {
  const tabs = [
    { to: '/admin/pengguna', label: 'Pengguna' },
    { to: '/admin', label: 'Akun Terkunci' },
  ] as const
  return (
    <nav aria-label="Halaman admin" className="flex gap-1 rounded-lg bg-permukaan p-1 text-sm sm:inline-flex">
      {tabs.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: true }}
          className="flex-1 rounded-md px-4 py-2 text-center font-medium sm:flex-none"
          activeProps={{ className: 'bg-kartu font-semibold text-teks shadow-sm', 'aria-current': 'page' }}
          inactiveProps={{ className: 'text-redup hover:text-teks' }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
