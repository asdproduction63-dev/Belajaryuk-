// Judul tab, meta description, dan tag Open Graph/Twitter untuk pratinjau tautan (WhatsApp,
// Telegram, Facebook, X). Root route memasang semua tag bawaan; route lain cukup memanggil
// seo({ judul, deskripsi }) di head-nya. Tag dengan name/property yang sama dari route yang
// lebih dalam menimpa bawaan root (lihat HeadContent TanStack Router).
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'

export const NAMA_SITUS = 'Belajar Yuk!!'
export const JUDUL_BAWAAN = `${NAMA_SITUS} — Buku Setoran Digital untuk Guru Ngaji`
export const DESKRIPSI_BAWAAN =
  'Catat setoran bacaan, hafalan, dan tajwid murid setiap hari, lalu lihat progres serta rekap pekanan dan bulanannya tanpa menghitung manual.'

const GAMBAR_OG = { path: '/brand/og-image.png', width: 1200, height: 630 }

// og:image wajib alamat lengkap (https://domain/...), bukan path relatif. Domain diambil dari
// request saat render server, atau dari alamat browser saat pindah halaman di sisi klien,
// jadi tetap benar di localhost, preview Vercel, maupun domain produksi.
const asalSitus = createIsomorphicFn()
  .server(() => new URL(getRequestUrl()).origin)
  .client(() => window.location.origin)

export function judulHalaman(judul?: string) {
  return judul ? `${judul} · ${NAMA_SITUS}` : JUDUL_BAWAAN
}

/** Tag judul (+ deskripsi bila diberikan) untuk satu halaman. */
export function seo({ judul, deskripsi }: { judul?: string; deskripsi?: string }) {
  const title = judulHalaman(judul)
  return [
    { title },
    { property: 'og:title', content: title },
    { name: 'twitter:title', content: title },
    ...(deskripsi
      ? [
          { name: 'description', content: deskripsi },
          { property: 'og:description', content: deskripsi },
          { name: 'twitter:description', content: deskripsi },
        ]
      : []),
  ]
}

/** Semua tag bawaan; dipasang sekali di root route. */
export function seoBawaan() {
  const gambar = `${asalSitus()}${GAMBAR_OG.path}`
  return [
    ...seo({ deskripsi: DESKRIPSI_BAWAAN }),
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: NAMA_SITUS },
    { property: 'og:locale', content: 'id_ID' },
    { property: 'og:image', content: gambar },
    { property: 'og:image:type', content: 'image/png' },
    { property: 'og:image:width', content: String(GAMBAR_OG.width) },
    { property: 'og:image:height', content: String(GAMBAR_OG.height) },
    { property: 'og:image:alt', content: `${NAMA_SITUS}: buku setoran digital untuk guru ngaji` },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:image', content: gambar },
  ]
}
