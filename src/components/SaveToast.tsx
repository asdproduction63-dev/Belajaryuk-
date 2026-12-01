import { useEffect } from 'react'
import { Ikon } from '#/components/Ikon'

export interface SaveToastData {
  id: number
  title: string
  detail: string
  /** Bila ada, toast menampilkan tombol "Urungkan". */
  onUndo?: () => void
}

interface SaveToastProps {
  toast: SaveToastData | null
  onClose: () => void
  durationMs?: number
}

/** Konfirmasi singkat setelah setoran tersimpan, dengan opsi urungkan. */
export function SaveToast({ toast, onClose, durationMs = 5000 }: SaveToastProps) {
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(onClose, durationMs)
    return () => clearTimeout(t)
  }, [toast, onClose, durationMs])

  if (!toast) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tinggi-bilah-bawah)+8rem)] z-30 flex justify-center px-4 md:bottom-6 md:left-[var(--lebar-sidebar)]">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-lg border border-garis-kuat bg-teks px-4 py-3 text-latar"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-aksen text-aksen-teks">
          <Ikon nama="centang" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{toast.title}</p>
          <p className="truncate text-xs text-latar/85">{toast.detail}</p>
        </div>
        {toast.onUndo && (
          <button
            type="button"
            onClick={toast.onUndo}
            className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-latar underline decoration-biru decoration-2 underline-offset-2 hover:bg-latar/10"
          >
            Urungkan
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="shrink-0 rounded-lg px-1.5 text-latar/85 hover:text-latar"
        >
          <Ikon nama="tutup" className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
