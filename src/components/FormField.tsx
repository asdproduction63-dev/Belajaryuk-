// Komponen formulir bersama: input/textarea berlabel dengan pesan error tepat di bawah kolom,
// pesan error umum, dan tombol kirim. Dipakai halaman masuk, daftar, dan tambah murid.
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Ikon } from '#/components/Ikon'
import { MemuatTertunda } from '#/components/TandaMemuat'

interface LabelProps {
  id: string
  label: string
  required?: boolean
}

function FieldLabel({ id, label, required }: LabelProps) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {label}
      {required ? (
        <span className="ml-0.5 text-teks" aria-hidden="true">
          *
        </span>
      ) : (
        <span className="ml-1 text-xs font-normal text-redup">(opsional)</span>
      )}
      {required && <span className="sr-only"> (wajib)</span>}
    </label>
  )
}

function FieldMessage({ id, error, hint }: { id: string; error?: string | null; hint?: string }) {
  if (error)
    return (
      <p id={`${id}-error`} className="mt-1 text-xs font-medium text-teks">
        <Ikon nama="peringatan" className="mr-1 h-3.5 w-3.5 -translate-y-px text-emas" />
        {error}
      </p>
    )
  if (hint)
    return (
      <p id={`${id}-hint`} className="mt-1 text-xs text-redup">
        {hint}
      </p>
    )
  return null
}

const controlClass = (error?: string | null) =>
  `mt-1 block w-full rounded-lg border px-3 py-2 text-base outline-none focus:ring-2 ${
    error ? 'border-emas focus:ring-emas-terang' : 'border-garis-kuat focus:border-aksen focus:ring-emas-terang/60'
  }`

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
  error?: string | null
  hint?: string
  /** Tampilkan penanda wajib (*) atau keterangan (opsional). Tanpa prop ini, label polos. */
  requiredMark?: boolean
}

export function Field({ label, error, hint, id, requiredMark, ...input }: FieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div>
      {requiredMark === undefined ? (
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
        </label>
      ) : (
        <FieldLabel id={id} label={label} required={requiredMark} />
      )}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={requiredMark || undefined}
        aria-describedby={describedBy}
        className={controlClass(error)}
        {...input}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  )
}

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string
  label: string
  error?: string | null
  hint?: string
  requiredMark?: boolean
}

export function TextAreaField({ label, error, hint, id, requiredMark = false, ...textarea }: TextAreaFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div>
      <FieldLabel id={id} label={label} required={requiredMark} />
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={requiredMark || undefined}
        aria-describedby={describedBy}
        className={controlClass(error)}
        {...textarea}
      />
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg border-l-4 border-emas bg-waspada px-3 py-2 text-sm text-teks">
      {message}
    </p>
  )
}

export function SubmitButton({
  busy,
  children,
  busyText,
  className = 'w-full',
}: {
  busy: boolean
  children: ReactNode
  busyText: string
  className?: string
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className={`${className} inline-flex items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover disabled:cursor-wait`}
    >
      <MemuatTertunda aktif={busy} />
      {busy ? busyText : children}
    </button>
  )
}
