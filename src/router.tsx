import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    // Data yang dimuat saat kursor diarahkan ke menu dipakai ulang bila diklik dalam 10 detik,
    // jadi halaman bisa langsung tampil tanpa menunggu database lagi.
    defaultPreloadStaleTime: 10_000,
    // Kerangka halaman (pendingComponent) baru muncul bila memuat > 150ms, lalu tampil minimal
    // 300ms agar tidak berkedip sekejap.
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
