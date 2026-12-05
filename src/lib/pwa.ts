// PWA: daftarkan service worker (public/sw.js) dan simpan tawaran "pasang aplikasi" dari browser.
//
// Browser (Chrome/Edge di Android & desktop) mengirim event `beforeinstallprompt` sekali, biasanya
// tak lama setelah halaman terbuka — sering sebelum guru membuka Pengaturan. Karena itu event-nya
// ditangkap di sini sejak awal (dipanggil dari __root) lalu disimpan sampai tombol "Pasang" ditekan.
// Safari iOS tidak punya event ini; pemasangan di sana lewat Bagikan → Tambahkan ke Layar Utama.
import { useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let tawaran: BeforeInstallPromptEvent | null = null
let terpasang = false
const pendengar = new Set<() => void>()
const kabari = () => pendengar.forEach((f) => f())

let sudahMulai = false

/** Panggil sekali di browser. Service worker hanya dipasang di build produksi. */
export function mulaiPwa() {
  if (sudahMulai || typeof window === 'undefined') return
  sudahMulai = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // tahan bilah bawaan browser; tawarkan lewat tombol di Pengaturan
    tawaran = e as BeforeInstallPromptEvent
    kabari()
  })
  window.addEventListener('appinstalled', () => {
    tawaran = null
    terpasang = true
    kabari()
  })

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // Setelah halaman selesai dimuat, supaya pendaftaran tidak berebut jaringan dengan halaman pertama.
    const daftar = () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
    if (document.readyState === 'complete') daftar()
    else window.addEventListener('load', daftar, { once: true })
  }
}

/** Sedang dibuka sebagai aplikasi terpasang (bukan tab browser biasa)? */
function modeAplikasi(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * terpasang = sudah dibuka sebagai aplikasi; bisa = browser siap menampilkan dialog pasang;
 * manual = dialog belum/tidak tersedia, jadi tampilkan langkah pemasangan sesuai perangkat.
 */
export type StatusPasang = 'terpasang' | 'bisa' | 'manual'

function bacaStatus(): StatusPasang {
  if (terpasang || modeAplikasi()) return 'terpasang'
  return tawaran ? 'bisa' : 'manual'
}

export type JenisPerangkat = 'ios' | 'android' | 'komputer'

export function jenisPerangkat(): JenisPerangkat {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'komputer'
}

let cache: StatusPasang | null = null
function snapshot(): StatusPasang {
  const s = bacaStatus()
  if (s !== cache) cache = s
  return cache
}

export function useStatusPasang(): StatusPasang {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f)
      return () => pendengar.delete(f)
    },
    snapshot,
    () => 'manual',
  )
}

/** Tampilkan dialog pasang bawaan browser. Mengembalikan true bila guru menyetujui. */
export async function pasangAplikasi(): Promise<boolean> {
  const t = tawaran
  if (!t) return false
  await t.prompt()
  const { outcome } = await t.userChoice
  tawaran = null // satu event hanya bisa dipakai sekali
  kabari()
  return outcome === 'accepted'
}
