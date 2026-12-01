// Pilihan sidebar ciut (ikon saja) di desktop — disimpan di perangkat (localStorage) dan
// dipasang ke <html data-sidebar="ciut"> oleh skrip kecil di __root sebelum halaman tergambar.
import { useCallback, useSyncExternalStore } from 'react'

export const SIDEBAR_KEY = 'ngaji-progress:sidebar'

const listeners = new Set<() => void>()
const baca = () => typeof document !== 'undefined' && document.documentElement.dataset.sidebar === 'ciut'

export function useSidebarCiut(): [boolean, () => void] {
  const ciut = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    baca,
    () => false,
  )
  const alihkan = useCallback(() => {
    const baru = !baca()
    if (baru) document.documentElement.dataset.sidebar = 'ciut'
    else delete document.documentElement.dataset.sidebar
    try {
      localStorage.setItem(SIDEBAR_KEY, baru ? 'ciut' : 'lebar')
    } catch {
      // penyimpanan diblokir (mode privat): pilihan tetap berlaku sampai halaman ditutup
    }
    for (const l of listeners) l()
  }, [])
  return [ciut, alihkan]
}
