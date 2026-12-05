// Satu keluarga ikon untuk seluruh aplikasi: SVG garis, kanvas 24×24, tebal garis 2,
// ujung & sambungan membulat, warna mengikuti tulisan (currentColor). Tidak memakai emoji.
// Ikon dekoratif (aria-hidden) secara bawaan; beri `label` bila ikon berdiri sendiri.
import type { ReactNode } from 'react'

const BENTUK = {
  catat: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 10h6M9 14h4" />
      <path d="m14.5 17.5 4-4 1.5 1.5-4 4H14.5z" />
    </>
  ),
  murid: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
      <path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.8c2 .6 3.2 2.3 3.5 5.2" />
    </>
  ),
  progres: <path d="M3 20h18M5 16l4.5-5 4 3.5L20 7M20 7h-4.5M20 7v4.5" />,
  mingguan: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17M7.5 14h9" />
    </>
  ),
  bulanan: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" />
    </>
  ),
  rekap: <path d="M4 20h16M7 20v-6M12 20V8M17 20v-9" />,
  pengaturan: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
      <circle cx="12" cy="12" r="6.8" />
    </>
  ),
  keluar: <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9.5 16.5 5 12l4.5-4.5M5 12h11" />,
  ciutkan: <path d="M11 17 6 12l5-5M18 17l-5-5 5-5" />,
  lebarkan: <path d="m13 17 5-5-5-5M6 17l5-5-5-5" />,
  kiri: <path d="m15 18-6-6 6-6" />,
  kanan: <path d="m9 18 6-6-6-6" />,
  panahKiri: <path d="M19 12H5M11 18l-6-6 6-6" />,
  panahKanan: <path d="M5 12h14M13 6l6 6-6 6" />,
  centang: <path d="m4.5 12.5 4.5 4.5L19.5 6.5" />,
  tutup: <path d="M6 6l12 12M18 6 6 18" />,
  kunci: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />,
  unduh: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  peringatan: <path d="M12 3.5 2.5 20h19zM12 10v4.5M12 17.2h.01" />,
  cari: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5.5 5.5" />
    </>
  ),
  naik: <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />,
  turun: <path d="M12 5v14M5.5 12.5 12 19l6.5-6.5" />,
  tetap: <path d="M5 12h14" />,
  stabil: <circle cx="12" cy="12" r="4" />,
  selesai: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.8 2.8L16.5 9.5" />
    </>
  ),
  matahari: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </>
  ),
  bulan: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  perangkat: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
      <path d="M9 20.5h6M12 16.5v4" />
    </>
  ),
  tunas:<path d="M12 21v-8M12 13c0-4-3-6.5-7.5-6.5 0 4.2 3 6.5 7.5 6.5ZM12 11c.4-3.6 3.2-6 7.5-6 0 4-3 6-7.5 6Z" />,
  /** Mushaf terbuka di atas rehal (halaman Al-Qur'an). */
  mushaf: (
    <>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v11.5C7 16 10 16.5 12 18c2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5ZM12 6.5V18" />
      <path d="m5 20.5 7-2.5 7 2.5" />
    </>
  ),
  putar: <path d="M7.5 5v14L19 12z" />,
  jeda: <path d="M8 5v14M16 5v14" />,
  suara: <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
} satisfies Record<string, ReactNode>

export type NamaIkon = keyof typeof BENTUK

export function Ikon({ nama, className = 'h-5 w-5', label }: { nama: NamaIkon; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      {BENTUK[nama]}
    </svg>
  )
}
