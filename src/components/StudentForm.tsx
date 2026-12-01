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
      className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-4 md:p-6"
    >
      <p className="text-xs text-slate-500">
        Kolom bertanda <span className="text-red-600">*</span> wajib diisi.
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
      <Field
        id="murid-level"
        label="Level"
        requiredMark={false}
        placeholder="mis. Iqro 4, Juz 30"
        value={values.level}
        onChange={set('level')}
        error={errors.level}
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

/** Gaya tombol sekunder (Batal / Kembali) — dipakai sebagai className <Link>. */
export const SECONDARY_BUTTON =
  'rounded-lg px-4 py-2.5 text-center font-semibold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50'
