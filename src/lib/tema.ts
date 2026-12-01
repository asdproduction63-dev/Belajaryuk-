// Pilihan tema terakhir guru di tab ini (dipakai <html data-theme> di __root).
// Saat guru mengganti tema, pilihan ini langsung diterapkan dan selalu menang atas data konteks
// yang mungkin masih dimuat ulang di latar belakang — jadi tidak ada kedip balik ke tema lama
// saat berganti cepat. Disimpan per teacherId, sehingga tidak terbawa ke akun lain di tab yang sama.
import { useSyncExternalStore } from 'react'
import type { Theme } from '#/lib/pengaturan-validation'

type TemaLokal = { teacherId: string; theme: Theme } | null

let current: TemaLokal = null
const listeners = new Set<() => void>()

export function setTemaLokal(teacherId: string, theme: Theme) {
  current = { teacherId, theme }
  for (const l of listeners) l()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Pilihan tema lokal untuk guru ini, atau null bila belum mengganti tema di tab ini. */
export function useTemaLokal(teacherId: string | undefined): Theme | null {
  const v = useSyncExternalStore(
    subscribe,
    () => current,
    () => null, // render server: selalu pakai nilai dari database
  )
  return v && teacherId && v.teacherId === teacherId ? v.theme : null
}
