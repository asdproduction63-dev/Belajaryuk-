// Form data murid (dipakai halaman Tambah Murid dan Ubah Profil).
// - Validasi sama dengan server (#/lib/murid-validation); pesan tampil di bawah kolom.
// - Isian TIDAK dikosongkan saat validasi/penyimpanan gagal.
import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { Field, FormError, SubmitButton, TextAreaField } from '#/components/FormField'
import type { MuridResult, StudentForm as StudentFormValues } from '#/lib/murid'
import { STUDENT_LIMITS, checkNewStudent } from '#/lib/murid-validation'
import type { StudentField, StudentFieldErrors } from '#/lib/murid-validation'
import type { Student } from '#/lib/setoran'

export const EMPTY_STUDENT_FORM: StudentFormValues = { name: '', level: '', target: '', phone: '', notes: '' }

export function studentToForm(s: Student): StudentFormValues {
  return { name: s.name, level: s.level, target: s.target, phone: s.phone, notes: s.notes }
}

const FIELD_ORDER: StudentField[] = ['name', 'level', 'target', 'phone', 'notes']

interface StudentFormProps {
  initial: StudentFormValues
  submitLabel: string
  /** Tombol Batal (biasanya <Link>), ditaruh di sebelah tombol simpan. */
  cancel: ReactNode
  onSubmit: (values: StudentFormValues) => Promise<MuridResult>
  /** Dipanggil setelah server menyimpan; form tidak mengurus navigasi sendiri. */
  onSaved: (student: Student) => void | Promise<void>
}

export function StudentForm({ initial, submitLabel, cancel, onSubmit, onSaved }: StudentFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<StudentFormValues>(initial)
  const [errors, setErrors] = useState<StudentFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (k: StudentField) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    // Hapus pesan kolom ini begitu guru mulai memperbaikinya.
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }))
  }

  /** Fokuskan kolom bermasalah pertama agar pesan di bawahnya langsung terlihat. */
  function focusFirstError(errs: StudentFieldErrors) {
    const first = FIELD_ORDER.find((k) => errs[k])
    if (first) formRef.current?.querySelector<HTMLElement>(`#murid-${first}`)?.focus()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setFormError(null)
    const { errors: errs } = checkNewStudent({ ...values })
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      focusFirstError(errs)
      return
    }

    setBusy(true)
    const result = await onSubmit(values)
    if (!result.ok) {
      setErrors(result.fields)
      if (Object.keys(result.fields).length > 0) focusFirstError(result.fields)
      else setFormError(result.message)
      setBusy(false)
      return
    }
    await onSaved(result.student)
    setBusy(false)
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-lg border border-garis bg-kartu p-4 md:p-6"
    >
      <p className="text-xs text-redup">
        Kolom bertanda <span className="text-teks">*</span> wajib diisi.
      </p>
      <FormError message={formError} />

      <Field
        id="murid-name"
        label="Nama murid"
        requiredMark
        autoComplete="off"
        maxLength={STUDENT_LIMITS.name + 20}
        value={values.name}
        onChange={set('name')}
        error={errors.name}
      />
      <PilihLevel
        value={values.level}
        error={errors.level}
        onChange={(level) => {
          setValues((v) => ({ ...v, level }))
          if (errors.level) setErrors((prev) => ({ ...prev, level: undefined }))
        }}
      />
      <Field
        id="murid-target"
        label="Target belajar"
        requiredMark={false}
        placeholder="mis. Lulus Iqro 6"
        value={values.target}
        onChange={set('target')}
        error={errors.target}
      />
      <Field
        id="murid-phone"
        label="Nomor telepon"
        requiredMark={false}
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="mis. 0812 3456 7890"
        value={values.phone}
        onChange={set('phone')}
        error={errors.phone}
        hint="Nomor wali/orang tua yang bisa dihubungi."
      />
      <TextAreaField
        id="murid-notes"
        label="Catatan"
        rows={3}
        value={values.notes}
        onChange={set('notes')}
        error={errors.notes}
        hint={`Maksimal ${STUDENT_LIMITS.notes} karakter.`}
      />

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        {cancel}
        <SubmitButton busy={busy} busyText="Menyimpan…" className="w-full sm:w-auto">
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  )
}

/** Pilihan level murid, dari tahap awal (1) sampai paling lanjut (5). */
export const LEVEL_OPTIONS = ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']

/** Level murid: pilih salah satu Level 1–5 (opsional; ketuk lagi untuk mengosongkan). */
function PilihLevel({
  value,
  error,
  onChange,
}: {
  value: string
  error?: string
  onChange: (level: string) => void
}) {
  // Level lama yang dulu diketik bebas tetap tampil sebagai pilihan, agar tidak hilang diam-diam.
  const lama = value !== '' && !LEVEL_OPTIONS.includes(value) ? value : null
  const pilihan = lama ? [...LEVEL_OPTIONS, lama] : LEVEL_OPTIONS
  return (
    <fieldset id="murid-level" tabIndex={-1} aria-invalid={error ? true : undefined}>
      <legend className="block text-sm font-medium">
        Level<span className="ml-1 text-xs font-normal text-redup">(opsional)</span>
      </legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {pilihan.map((lv) => {
          const aktif = value === lv
          return (
            <label
              key={lv}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-aksen ${
                aktif ? 'border-aksen bg-aksen text-aksen-teks' : 'border-garis-kuat hover:bg-permukaan'
              }`}
            >
              <input
                type="radio"
                name="murid-level"
                value={lv}
                checked={aktif}
                onChange={() => onChange(lv)}
                onClick={() => aktif && onChange('')}
                className="sr-only"
              />
              {lv}
            </label>
          )
        })}
      </div>
      {error ? (
        <p className="mt-1 text-xs font-medium text-teks">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-redup">
          {lama
            ? `"${lama}" adalah level lama. Pilih Level 1–5 untuk menggantinya.`
            : 'Ketuk level yang sedang dipilih untuk mengosongkannya.'}
        </p>
      )}
    </fieldset>
  )
}

/** Gaya tombol sekunder (Batal / Kembali) — dipakai sebagai className <Link>. */
export const SECONDARY_BUTTON =
  'rounded-lg px-4 py-2.5 text-center font-semibold text-redup ring-1 ring-garis-kuat hover:bg-permukaan'
