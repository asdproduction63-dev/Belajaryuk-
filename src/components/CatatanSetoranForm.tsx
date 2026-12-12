// Bagian "Catatan Bacaan & PR" di form Catat Setoran. Semua isian opsional dan
// ikut tersimpan bersama setoran dalam satu kali "Simpan & Lanjut".
// (Nilai makhraj & hukum bacaan ada di baris Tajwid pada bagian Breakdown, #/components/BreakdownForm.)
import { useState } from 'react'
import { TextAreaField } from '#/components/FormField'
import { SESSION_NOTES_MAX } from '#/lib/score'
import type { SessionFieldErrors } from '#/lib/setoran'

export interface CatatanValues {
  readingNotes: string
  homework: string
}

export const EMPTY_CATATAN: CatatanValues = { readingNotes: '', homework: '' }

/** Validasi bagian ini di browser (aturan sama dengan server). */
export function checkCatatan(v: CatatanValues) {
  const errors: SessionFieldErrors = {}
  if (v.readingNotes.trim().length > SESSION_NOTES_MAX)
    errors.readingNotes = `Catatan kesalahan bacaan maksimal ${SESSION_NOTES_MAX} karakter.`
  if (v.homework.trim().length > SESSION_NOTES_MAX)
    errors.homework = `PR / tugas rumah maksimal ${SESSION_NOTES_MAX} karakter.`
  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: {
      readingNotes: v.readingNotes.trim() || null,
      homework: v.homework.trim() || null,
    },
  }
}

type Key = keyof CatatanValues

export function CatatanSetoranForm({
  values,
  onChange,
  showErrors,
  serverErrors,
  onFieldEdit,
  bahasaArab = false,
}: {
  /** Pertemuan khusus Bahasa Arab: langkah 3 (materi & nilai Qur'an disembunyikan), hanya PR. */
  bahasaArab?: boolean
  values: CatatanValues
  onChange: (v: CatatanValues) => void
  /** Tampilkan semua error (setelah guru menekan Simpan). */
  showErrors: boolean
  /** Pesan per kolom dari server (422); induk menghapusnya lewat onFieldEdit saat kolom diubah. */
  serverErrors: SessionFieldErrors
  onFieldEdit: (field: keyof SessionFieldErrors) => void
}) {
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({})
  const check = checkCatatan(values)

  function bind(key: Key) {
    const local = check.errors[key]
    return {
      value: values[key],
      onChange: (e: { target: { value: string } }) => {
        onFieldEdit(key)
        onChange({ ...values, [key]: e.target.value })
      },
      onBlur: () => setTouched((s) => ({ ...s, [key]: true })),
      error: local && (touched[key] || showErrors) ? local : (serverErrors[key] ?? null),
    }
  }

  return (
    <fieldset className="space-y-4">
      <legend className="langkah">
        {bahasaArab ? (
          <>
            <span className="langkah-no">3.</span> PR
          </>
        ) : (
          <>
            <span className="langkah-no">5.</span> Catatan Bacaan &amp; PR
          </>
        )}
      </legend>
      <p className="-mt-2 text-xs text-redup">
        {bahasaArab ? 'Boleh dikosongkan.' : 'Semua isian di bagian ini boleh dikosongkan.'}
      </p>

      {!bahasaArab && (
        <TextAreaField
          id="setoran-reading-notes"
          label="Catatan kesalahan bacaan"
          rows={3}
          placeholder="Mis. mad thabi'i kurang panjang di ayat 5; ghunnah belum jelas."
          maxLength={SESSION_NOTES_MAX + 200}
          {...bind('readingNotes')}
        />
      )}

      <TextAreaField
        id="setoran-homework"
        label="PR / tugas rumah"
        rows={3}
        placeholder={
          bahasaArab ? 'Mis. hafalkan 5 kosakata warna dan tulis dalam huruf Arab.' : 'Mis. ulangi Al-Mulk 1–10 tiga kali sebelum tidur.'
        }
        maxLength={SESSION_NOTES_MAX + 200}
        {...bind('homework')}
      />
    </fieldset>
  )
}
