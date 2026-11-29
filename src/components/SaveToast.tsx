import { useEffect } from 'react'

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
    <div className="pointer-events-none fixed inset-x-0 bottom-32 z-20 flex justify-center px-4 md:bottom-6">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-sm">
          ✓
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{toast.title}</p>
          <p className="truncate text-xs text-slate-300">{toast.detail}</p>
        </div>
        {toast.onUndo && (
          <button
            type="button"
            onClick={toast.onUndo}
            className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-emerald-300 hover:bg-white/10"
          >
            Urungkan
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="shrink-0 rounded-lg px-1.5 text-slate-400 hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  )
}
