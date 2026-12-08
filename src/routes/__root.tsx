import { HeadContent, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { HalamanTidakDitemukan } from '#/components/HalamanTidakDitemukan'
import { LayarMemuatAwal } from '#/components/TandaMemuat'
import { useMemuatAwal } from '#/lib/memuat-awal'
import { DEFAULT_THEME } from '#/lib/pengaturan-validation'
import { mulaiPwa } from '#/lib/pwa'
import { seo, seoBawaan } from '#/lib/seo'
import type { Theme } from '#/lib/pengaturan-validation'
import { SIDEBAR_KEY } from '#/lib/sidebar'
import { useTemaLokal } from '#/lib/tema'

import appCss from '../styles.css?url'

// Dijalankan sebelum halaman tergambar: pasang pilihan sidebar ciut yang tersimpan di perangkat
// (localStorage) ke <html data-sidebar>, supaya lebar sidebar langsung benar tanpa kedip.
const SKRIP_SIDEBAR = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==='ciut')document.documentElement.setAttribute('data-sidebar','ciut')}catch(e){}`

export const Route = createRootRoute({
  head: ({ match }) => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      // Judul, description, Open Graph & Twitter Card bawaan (lihat #/lib/seo).
      ...seoBawaan(),
      // Alamat tak dikenal: judul tab khusus dan jangan diindeks mesin pencari.
      ...(match.status === 'notFound' || match._notFound
        ? [...seo({ judul: 'Halaman Tidak Ditemukan' }), { name: 'robots', content: 'noindex' }]
        : []),
      { name: 'theme-color', content: '#0b1630' },
      // Saat dipasang ke layar utama iPhone/iPad: tampil tanpa bilah Safari, dengan nama pendek.
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Belajar Yuk!!' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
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
  // Alamat yang tidak cocok dengan route mana pun → halaman 404 khusus.
  notFoundComponent: HalamanTidakDitemukan,
})

/**
 * Bilah progres global di tepi atas layar: muncul setiap kali router memeriksa sesi (beforeLoad)
 * atau memuat data halaman berikutnya, termasuk saat ganti pekan/bulan di Rekap. Bilah maju
 * cepat lalu melambat mendekati 90% selama menunggu, dan penuh lalu memudar begitu halaman siap.
 * Lebar bilah tidak bisa menebak waktu sebenarnya, jadi ini hanya tanda "sedang memuat".
 */
function IndikatorMemuat() {
  const sibuk = useRouterState({ select: (s) => s.status === 'pending' || s.isLoading })
  const layarPenuh = useMemuatAwal() // setelah masuk, logo besar di tengah layar yang dipakai
  const aktif = sibuk && !layarPenuh
  const [lebar, setLebar] = useState(0) // persen
  const [tampak, setTampak] = useState(false)

  useEffect(() => {
    if (aktif) {
      setTampak(true)
      setLebar(12)
      const t = window.setInterval(() => setLebar((w) => w + (90 - w) * 0.12), 250)
      return () => window.clearInterval(t)
    }
    setLebar((w) => (w === 0 ? 0 : 100))
    const t = window.setTimeout(() => {
      setTampak(false)
      setLebar(0)
    }, 350)
    return () => window.clearTimeout(t)
  }, [aktif])

  return (
    <>
      <div aria-hidden="true" className={`bilah-progres print:hidden ${tampak ? 'bilah-progres-tampak' : ''}`}>
        <div className="bilah-progres-isi" style={{ width: `${lebar}%` }} />
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {aktif ? 'Memuat halaman…' : ''}
      </div>
    </>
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
  useEffect(mulaiPwa, [])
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
