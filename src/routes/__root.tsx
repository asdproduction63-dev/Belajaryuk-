import { HeadContent, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import { LayarMemuatAwal, LogoMemuat, useTertunda } from '#/components/TandaMemuat'
import { useMemuatAwal } from '#/lib/memuat-awal'
import { DEFAULT_THEME } from '#/lib/pengaturan-validation'
import type { Theme } from '#/lib/pengaturan-validation'
import { SIDEBAR_KEY } from '#/lib/sidebar'
import { useTemaLokal } from '#/lib/tema'

import appCss from '../styles.css?url'

// Dijalankan sebelum halaman tergambar: pasang pilihan sidebar ciut yang tersimpan di perangkat
// (localStorage) ke <html data-sidebar>, supaya lebar sidebar langsung benar tanpa kedip.
const SKRIP_SIDEBAR = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==='ciut')document.documentElement.setAttribute('data-sidebar','ciut')}catch(e){}`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        title: 'Catat Setoran',
      },
      { name: 'theme-color', content: '#0b1630' },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      // Ikon aplikasi = versi logo tanpa tulisan (BELAJAR YUK/BelajarYuk-ikon.png, diperkecil).
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/brand/favicon-32.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/brand/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
})

/**
 * Animasi tunggu global: logo guru kecil di pojok atas, tampil saat router memeriksa sesi
 * (beforeLoad) atau memuat data halaman berikutnya — hanya bila lebih lama dari 300 ms.
 */
function IndikatorMemuat() {
  const sibuk = useRouterState({ select: (s) => s.status === 'pending' || s.isLoading })
  const layarPenuh = useMemuatAwal() // setelah masuk, logo besar di tengah layar yang dipakai
  const tampil = useTertunda(sibuk && !layarPenuh)
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-3 z-50 print:hidden"
    >
      {tampil && (
        <span className="flex items-center gap-2 rounded-md border border-garis bg-kartu px-2.5 py-1.5 text-xs font-medium text-teks">
          <LogoMemuat ukuran="h-5 w-5" />
          Memuat…
        </span>
      )}
    </div>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  // Tema guru yang sedang masuk (dari beforeLoad layout _app → getCurrentTeacher).
  // Halaman tanpa login (masuk, daftar, lupa sandi) memakai bawaan: ikuti sistem.
  // Pilihan yang baru diklik di Pengaturan (useTemaLokal) didahulukan agar tidak berkedip.
  const teacher = useRouterState({
    select: (s) => {
      const ctx = s.matches.find((m) => m.routeId === '/_app')?.context as
        | { teacher?: { id: string; theme: Theme } }
        | undefined
      return ctx?.teacher ? { id: ctx.teacher.id, theme: ctx.teacher.theme } : null
    },
    structuralSharing: true,
  })
  const lokal = useTemaLokal(teacher?.id)
  const theme = teacher ? (lokal ?? teacher.theme) : DEFAULT_THEME
  return (
    // suppressHydrationWarning: data-sidebar dipasang skrip di atas sebelum React mengambil alih.
    <html lang="id" data-theme={theme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_SIDEBAR }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <IndikatorMemuat />
        <LayarMemuatAwal />
        <Scripts />
      </body>
    </html>
  )
}
