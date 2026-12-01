// Penanda "sedang masuk ke halaman utama" — dinyalakan halaman masuk setelah login berhasil,
// dimatikan setelah sesi diperiksa & data awal halaman tujuan selesai dimuat. Dipakai
// LayarMemuatAwal (#/components/TandaMemuat) untuk menampilkan logo di tengah layar.
import { useSyncExternalStore } from 'react'

let aktif = false
const listeners = new Set<() => void>()
const kabari = () => {
  for (const l of listeners) l()
}

export function mulaiMemuatAwal() {
  aktif = true
  kabari()
}

export function selesaiMemuatAwal() {
  aktif = false
  kabari()
}

export function useMemuatAwal(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => aktif,
    () => false,
  )
}
