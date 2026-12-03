// Bagian "Catatan Bacaan & Tajwid" di form Catat Setoran. Semua isian opsional dan
// ikut tersimpan bersama setoran dalam satu kali "Simpan & Lanjut".
import { useState } from 'react'
import { Field, TextAreaField } from '#/components/FormField'
import { SESSION_NOTES_MAX, combineTajwid, validateOptionalScore } from '#/lib/score'
import type { SessionFieldErrors } from '#/lib/setoran'

export interface TajwidNotesValues {
  readingNotes: string
  makhraj: string
  hukum: string
  homework: string
}

export const EMPTY_TAJWID_NOTES: TajwidNotesValues = { readingNotes: '', makhraj: '', hukum: '', homework: '' }

export const TAJWID_LABEL = { makhraj: 'Nilai makhraj', hukum: 'Nilai hukum bacaan' } as const

/** Validasi bagian ini di browser (aturan sama dengan server). */
export function checkTajwidNotes(v: TajwidNotesValues) {
  const makhraj = validateOptionalScore(v.makhraj, TAJWID_LABEL.makhraj)
  const hukum = validateOptionalScore(v.hukum, TAJWID_LABEL.hukum)
  const errors: SessionFieldErrors = {}
  if (!makhraj.ok) errors.tajwidMakhraj = makhraj.error
  if (!hukum.ok) errors.tajwidHukum = hukum.error
  if (v.readingNotes.trim().length > SESSION_NOTES_MAX)
    errors.readingNotes = `Catatan kesalahan bacaan maksimal ${SESSION_NOTES_MAX} karakter.`
  if (v.homework.trim().length > SESSION_NOTES_MAX)
    errors.homework = `PR / tugas rumah maksimal ${SESSION_NOTES_MAX} karakter.`
  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: {
      readingNotes: v.readingNotes.trim() || null,
      tajwidMakhraj: makhraj.ok ? makhraj.value : null,
      tajwidHukum: hukum.ok ? hukum.value : null,
      homework: v.homework.trim() || null,
    },
  }
}

type Key = keyof TajwidNotesValues
const FIELD_OF: Record<Key, keyof SessionFieldErrors> = {
  readingNotes: 'readingNotes',
  makhraj: 'tajwidMakhraj',
  hukum: 'tajwidHukum',
  homework: 'homework',
}

export function TajwidNotesForm({
  values,
  onChange,
  showErrors,
  serverErrors,
  onFieldEdit,
}: {
  values: TajwidNotesValues
  onChange: (v: TajwidNotesValues) => void
  /** Tampilkan semua error (setelah guru menekan Simpan). */
  showErrors: boolean
  /** Pesan per kolom dari server (422); induk menghapusnya lewat onFieldEdit saat kolom diubah. */
  serverErrors: SessionFieldErrors
  onFieldEdit: (field: keyof SessionFieldErrors) => void
}) {
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({})
  const check = checkTajwidNotes(values)
  const combined = combineTajwid(check.value.tajwidMakhraj, check.value.tajwidHukum)

  function errorFor(key: Key): string | null {
    const field = FIELD_OF[key]
    const local = check.errors[field]
    if (local && (touched[key] || showErrors)) return local
    return serverErrors[field] ?? null
  }

  function bind(key: Key) {
    return {
      value: values[key],
      onChange: (e: { target: { value: string } }) => {
        onFieldEdit(FIELD_OF[key])
        onChange({ ...values, [key]: e.target.value })
      },
      onBlur: () => setTouched((s) => ({ ...s, [key]: true })),
      error: errorFor(key),
    }
  }

  return (
    <fieldset className="space-y-4">
      <legend className="langkah"><span className="langkah-no">4.</span> Catatan Bacaan &amp; Tajwid</legend>
      <p className="-mt-2 text-xs text-redup">Semua isian di bagian ini boleh dikosongkan.</p>

      <TextAreaField
        id="setoran-reading-notes"
        label="Catatan kesalahan bacaan"
        rows={3}
        placeholder="Mis. mad thabi'i kurang panjang di ayat 5; ghunnah belum jelas."
        maxLength={SESSION_NOTES_MAX + 200}
        {...bind('readingNotes')}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field
          id="setoran-tajwid-makhraj"
          label={TAJWID_LABEL.makhraj}
          requiredMark={false}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="0–100"
          autoComplete="off"
          {...bind('makhraj')}
        />
        <Field
          id="setoran-tajwid-hukum"
          label={TAJWID_LABEL.hukum}
          requiredMark={false}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="0–100"
          autoComplete="off"
          {...bind('hukum')}
        />
      </div>
      <p className="text-xs text-redup" aria-live="polite">
        {combined === null ? (
          'Nilai tajwid gabungan: belum ada (isi salah satu atau kedua nilai)'
        ) : (
          <>
            Nilai tajwid gabungan: <span className="font-semibold text-tautan">{combined}</span>
            {check.value.tajwidMakhraj !== null && check.value.tajwidHukum !== null
              ? ' (rata-rata makhraj & hukum bacaan)'
              : ' (dari satu nilai yang diisi)'}
          </>
        )}
      </p>

      <TextAreaField
        id="setoran-homework"
        label="PR / tugas rumah"
        rows={3}
        placeholder="Mis. ulangi Al-Mulk 1–10 tiga kali sebelum tidur."
        maxLength={SESSION_NOTES_MAX + 200}
        {...bind('homework')}
      />
    </fieldset>
  )
}
