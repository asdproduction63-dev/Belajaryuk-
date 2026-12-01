// Komponen formulir bersama: input/textarea berlabel dengan pesan error tepat di bawah kolom,
// pesan error umum, dan tombol kirim. Dipakai halaman masuk, daftar, dan tambah murid.
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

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
        <span className="ml-0.5 text-red-600" aria-hidden="true">
          *
        </span>
      ) : (
        <span className="ml-1 text-xs font-normal text-slate-400">(opsional)</span>
      )}
      {required && <span className="sr-only"> (wajib)</span>}
    </label>
  )
}

function FieldMessage({ id, error, hint }: { id: string; error?: string | null; hint?: string }) {
  if (error)
    return (
      <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
        {error}
      </p>
    )
  if (hint)
    return (
      <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
        {hint}
      </p>
    )
  return null
}

const controlClass = (error?: string | null) =>
  `mt-1 block w-full rounded-lg border px-3 py-2 text-base outline-none focus:ring-2 ${
    error ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:border-emerald-500 focus:ring-emerald-100'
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
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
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
      className={`${className} rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60`}
    >
      {busy ? busyText : children}
    </button>
  )
}
