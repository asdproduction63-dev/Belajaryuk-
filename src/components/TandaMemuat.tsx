// Animasi tunggu dari logo guru: ikon Belajar Yuk!! (public/brand/ikon-192.png, dari
// BELAJAR YUK/BelajarYuk-ikon.png) yang berdenyut halus. Bukan gambar pengganti/inisial.
// - Ditunda TUNDA_MEMUAT_MS (300 ms): pemuatan yang lebih cepat tidak memunculkan apa pun,
//   jadi tidak berkedip.
// - Bila perangkat meminta animasi dikurangi, logo tampil diam (lihat .tanda-memuat di styles.css).
import { useEffect, useState } from 'react'
import { Logo } from '#/components/Logo'
import { useRouterState } from '@tanstack/react-router'
import { selesaiMemuatAwal, useMemuatAwal } from '#/lib/memuat-awal'

export const TUNDA_MEMUAT_MS = 300

/** true hanya bila `aktif` sudah bertahan lebih dari `tunda` ms. */
export function useTertunda(aktif: boolean, tunda = TUNDA_MEMUAT_MS): boolean {
  const [tampil, setTampil] = useState(false)
  useEffect(() => {
    if (!aktif) {
      setTampil(false)
      return
    }
    const t = setTimeout(() => setTampil(true), tunda)
    return () => clearTimeout(t)
  }, [aktif, tunda])
  return tampil
}

/** Logo berdenyut kecil. `ukuran` = kelas tinggi/lebar Tailwind. */
export function LogoMemuat({ ukuran = 'h-5 w-5', label }: { ukuran?: string; label?: string }) {
  return (
    <img
      src="/brand/ikon-192.png"
      width={192}
      height={192}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      className={`tanda-memuat inline-block shrink-0 rounded-[22%] object-contain ${ukuran}`}
    />
  )
}

/** Logo memuat yang hanya muncul setelah 300 ms (untuk di dalam tombol simpan). */
export function MemuatTertunda({ aktif, ukuran = 'h-5 w-5' }: { aktif: boolean; ukuran?: string }) {
  const tampil = useTertunda(aktif)
  return tampil ? <LogoMemuat ukuran={ukuran} /> : null
}

/**
 * Layar tunggu setelah masuk: logo guru di tengah layar berlatar krem (latar tema), berdenyut
 * halus. Muncul hanya bila proses (periksa sesi + muat data awal) lewat dari 300 ms, lalu hilang
 * memudar 200 ms. Menutup halaman masuk sampai halaman tujuan siap, jadi tidak ada layar kosong
 * atau lompatan tata letak.
 */
export function LayarMemuatAwal() {
  const aktif = useMemuatAwal()
  // Selesai = halaman tujuan (bukan /masuk) sudah tergambar dan router diam. Tidak bergantung pada
  // janji navigasi, karena halaman masuk sendiri mengalihkan begitu sesi ada.
  const siap = useRouterState({
    select: (s) => s.status === 'idle' && !s.isLoading && !!s.resolvedLocation && s.resolvedLocation.pathname !== '/masuk',
  })
  useEffect(() => {
    if (aktif && siap) selesaiMemuatAwal()
  }, [aktif, siap])
  useEffect(() => {
    if (!aktif) return
    const t = setTimeout(selesaiMemuatAwal, 20000) // pengaman: jangan pernah menutup layar selamanya
    return () => clearTimeout(t)
  }, [aktif])
  const lewatTunda = useTertunda(aktif)
  const [keluar, setKeluar] = useState(false)
  const [terlihat, setTerlihat] = useState(false)

  useEffect(() => {
    if (lewatTunda) setTerlihat(true)
  }, [lewatTunda])
  useEffect(() => {
    if (aktif || !terlihat) return
    setKeluar(true)
    const t = setTimeout(() => {
      setTerlihat(false)
      setKeluar(false)
    }, 200)
    return () => clearTimeout(t)
  }, [aktif, terlihat])

  if (!terlihat) return null
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman utama"
      className={`layar-memuat fixed inset-0 z-[60] flex items-center justify-center bg-latar print:hidden ${
        keluar ? 'layar-memuat-keluar' : ''
      }`}
    >
      <div className="tanda-memuat">
        <Logo varian="tagline" className="h-16 sm:h-20" />
      </div>
    </div>
  )
}
