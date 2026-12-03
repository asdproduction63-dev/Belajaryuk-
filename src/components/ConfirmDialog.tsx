// Dialog konfirmasi berbasis <dialog> bawaan browser (fokus terkunci, tombol Esc = batal).
import { useEffect, useRef } from 'react'
import { MemuatTertunda } from '#/components/TandaMemuat'
import type { ReactNode } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  busy?: boolean
  busyLabel?: string
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busy = false,
  busyLabel = 'Memproses…',
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault() // Esc: tutup lewat state, bukan langsung oleh browser
        if (!busy) onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-garis-kuat bg-kartu p-0 text-teks backdrop:bg-navy/50"
    >
      <div className="space-y-3 p-5">
        <h2 id="confirm-title" className="font-serif text-xl font-semibold">
          {title}
        </h2>
        <div className="space-y-2 text-sm text-redup">{children}</div>
        {error && (
          <p role="alert" className="rounded-lg bg-waspada px-3 py-2 text-sm text-teks">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg px-4 py-2.5 font-semibold text-redup ring-1 ring-garis-kuat hover:bg-permukaan disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover disabled:cursor-wait"
          >
            <MemuatTertunda aktif={busy} />
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
