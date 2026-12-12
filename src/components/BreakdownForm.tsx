// Bagian "Breakdown" di form Catat Setoran: nilai & catatan per aspek (Ziyadah, Murojaah, Tajwid,
// Tahsin, Bahasa Arab, Persiapan Ulangan). Tertutup di awal; tombol Breakdown membuka pilihan aspek,
// dan hanya aspek yang dipilih yang menampilkan isian. Semua opsional dan ikut tersimpan bersama
// setoran dalam satu kali "Simpan & Lanjut". Nilai Tajwid diisi lewat makhraj & hukum bacaan.
// Aspek terpilih disimpan induk (halaman Catat Setoran), karena pertemuan khusus Bahasa Arab
// menyembunyikan materi & nilai Qur'an di halaman itu (lihat isArabicOnlySelection).
import { useState } from 'react'
import { ASPECTS, ASPECT_NOTES_MAX } from '#/lib/breakdown'
import type { AspectDef, AspectKey, BreakdownFields } from '#/lib/breakdown'
import { SCORE_MAX, SCORE_MIN, combineTajwid, scoreLabel, validateOptionalScore } from '#/lib/score'
import type { SessionFieldErrors } from '#/lib/setoran'
import { Ikon } from '#/components/Ikon'

/** Isian mentah form (teks), per kolom Session. */
export type BreakdownValues = Record<keyof BreakdownFields | 'tajwidMakhraj' | 'tajwidHukum', string>
type Key = keyof BreakdownValues

export const EMPTY_BREAKDOWN: BreakdownValues = {
  ziyadahScore: '',
  ziyadahNotes: '',
  murojaahScore: '',
  murojaahNotes: '',
  tajwidMakhraj: '',
  tajwidHukum: '',
  tajwidNotes: '',
  tahsinScore: '',
  tahsinNotes: '',
  arabicNotes: '',
  examPrepScore: '',
  examPrepNotes: '',
}

const TAJWID_SCORES = [
  { field: 'tajwidMakhraj', label: 'Makhraj', errorLabel: 'Nilai makhraj' },
  { field: 'tajwidHukum', label: 'Hukum bacaan', errorLabel: 'Nilai hukum bacaan' },
] as const

/** Aspek yang tampil terpilih: dipilih guru, atau sudah berisi (mis. setelah "Urungkan"). */
export function selectedAspects(v: BreakdownValues, picked: ReadonlySet<AspectKey>): Set<AspectKey> {
  const s = new Set(picked)
  for (const a of ASPECTS) if (aspectFields(a).some((f) => v[f].trim())) s.add(a.key)
  return s
}

/** Pertemuan khusus Bahasa Arab: hanya aspek Bahasa Arab yang dipilih → tanpa materi & nilai Qur'an. */
export function isArabicOnlySelection(selected: ReadonlySet<AspectKey>): boolean {
  return selected.size === 1 && selected.has('arabic')
}

/** Validasi bagian ini di browser (aturan sama dengan server). */
export function checkBreakdown(v: BreakdownValues, selected: ReadonlySet<AspectKey>) {
  const errors: SessionFieldErrors = {}
  // Tanpa materi & nilai Qur'an, catatan Bahasa Arab adalah isi pertemuannya (server mewajibkannya).
  if (isArabicOnlySelection(selected) && !v.arabicNotes.trim()) {
    errors.arabicNotes = 'Catatan Bahasa Arab wajib diisi untuk pertemuan Bahasa Arab.'
  }
  const value: Partial<Record<Key, number | string | null>> = {}

  function score(field: Key, label: string) {
    const r = validateOptionalScore(v[field], label)
    if (!r.ok) errors[field] = r.error
    value[field] = r.ok ? r.value : null
  }

  for (const t of TAJWID_SCORES) score(t.field, t.errorLabel)
  for (const a of ASPECTS) {
    if (a.scoreField) score(a.scoreField, `Nilai ${a.label}`)
    const notes = v[a.notesField].trim()
    if (notes.length > ASPECT_NOTES_MAX) errors[a.notesField] ??= `Catatan ${a.label} maksimal ${ASPECT_NOTES_MAX} karakter.`
    value[a.notesField] = notes || null
  }
  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: value as BreakdownFields & { tajwidMakhraj: number | null; tajwidHukum: number | null },
  }
}

export function BreakdownForm({
  values,
  onChange,
  picked,
  onPickedChange,
  showErrors,
  serverErrors,
  onFieldEdit,
}: {
  values: BreakdownValues
  onChange: (v: BreakdownValues) => void
  /** Aspek yang dipilih guru (aspek berisi otomatis ikut terpilih, lihat selectedAspects). */
  picked: ReadonlySet<AspectKey>
  onPickedChange: (p: Set<AspectKey>) => void
  /** Tampilkan semua error (setelah guru menekan Simpan). */
  showErrors: boolean
  /** Pesan per kolom dari server (422); induk menghapusnya lewat onFieldEdit saat kolom diubah. */
  serverErrors: SessionFieldErrors
  onFieldEdit: (field: keyof SessionFieldErrors) => void
}) {
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({})
  const selected = selectedAspects(values, picked)
  const check = checkBreakdown(values, selected)
  const filledCount = ASPECTS.filter((a) => aspectFields(a).some((f) => values[f].trim())).length
  const [open, setOpen] = useState(selected.size > 0)
  const shown = ASPECTS.filter((a) => selected.has(a.key))
  // Error tidak boleh tersembunyi di panel tertutup (fokus ke error pertama mencari di DOM).
  const hasError = ASPECTS.some((a) => aspectFields(a).some((f) => errorFor(f)))
  const isOpen = open || hasError

  function toggleAspect(a: AspectDef) {
    const on = selected.has(a.key)
    const next = new Set(selected)
    if (on) next.delete(a.key)
    else next.add(a.key)
    onPickedChange(next)
    // Aspek yang dibatalkan dikosongkan, supaya tidak ada isian tersembunyi yang ikut tersimpan.
    if (on) {
      const cleared = { ...values }
      for (const f of aspectFields(a)) {
        cleared[f] = ''
        onFieldEdit(f)
      }
      onChange(cleared)
    }
  }

  function errorFor(key: Key): string | null {
    const local = check.errors[key]
    if (local && (touched[key] || showErrors)) return local
    return serverErrors[key] ?? null
  }

  function bind(key: Key) {
    return {
      value: values[key],
      onChange: (e: { target: { value: string } }) => {
        onFieldEdit(key)
        onChange({ ...values, [key]: e.target.value })
      },
      onBlur: () => setTouched((s) => ({ ...s, [key]: true })),
      error: errorFor(key),
    }
  }

  return (
    <fieldset className="space-y-3">
      <legend className="langkah">
        <span className="langkah-no">2.</span> Breakdown
      </legend>
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls="breakdown-panel"
        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border px-4 py-2 text-left font-semibold transition ${
          isOpen ? 'border-aksen bg-sorot' : 'border-garis-kuat bg-kartu hover:border-aksen'
        }`}
      >
        <span>
          Breakdown
          <span className="ml-2 text-sm font-normal text-redup">
            {filledCount > 0
              ? `${filledCount} aspek terisi`
              : isOpen
                ? 'pilih aspek pertemuan hari ini'
                : 'opsional · klik untuk memilih aspek'}
          </span>
        </span>
        <Ikon nama="kanan" className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
      </button>

      {isOpen && (
        <div id="breakdown-panel" className="space-y-3">
          <div role="group" aria-label="Aspek yang dipelajari hari ini" className="flex flex-wrap gap-2">
            {ASPECTS.map((a) => {
              const on = selected.has(a.key)
              return (
                <button
                  key={a.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleAspect(a)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition md:min-h-9 ${
                    on
                      ? 'border-aksen bg-aksen text-aksen-teks'
                      : 'border-garis-kuat bg-kartu text-teks hover:border-aksen'
                  }`}
                >
                  {on && <Ikon nama="centang" className="h-4 w-4" />}
                  {a.label}
                </button>
              )
            })}
          </div>

          {shown.length === 0 ? (
            <p className="text-xs text-redup">Pilih satu atau beberapa aspek di atas untuk mengisi nilai dan catatannya.</p>
          ) : (
            <div className="divide-y divide-garis rounded-lg border border-garis">
              {shown.map((a) => (
                <AspekBaris key={a.key} aspect={a} bind={bind} tajwid={a.key === 'tajwid' ? check.value : null} />
              ))}
            </div>
          )}

          {isArabicOnlySelection(selected) && (
            <p className="pesan bg-sorot text-sm">
              <Ikon nama="mushaf" className="mt-px h-4 w-4" />
              <span>
                Pertemuan Bahasa Arab: materi dan nilai Qur'an tidak diisi. Cukup isi catatan di atas dan PR di
                langkah berikutnya.
              </span>
            </p>
          )}
        </div>
      )}
    </fieldset>
  )
}

/** Semua kolom isian satu aspek (Tajwid: makhraj & hukum; Bahasa Arab: catatan saja). */
function aspectFields(a: AspectDef): Key[] {
  const scores: Key[] =
    a.score === 'own' ? [a.scoreField] : a.score === 'tajwid' ? TAJWID_SCORES.map((t) => t.field) : []
  return [...scores, a.notesField]
}

type Bind = (key: Key) => {
  value: string
  onChange: (e: { target: { value: string } }) => void
  onBlur: () => void
  error: string | null
}

function AspekBaris({
  aspect: a,
  bind,
  tajwid,
}: {
  aspect: AspectDef
  bind: Bind
  /** Nilai makhraj & hukum yang sudah divalidasi (hanya untuk baris Tajwid). */
  tajwid: { tajwidMakhraj: number | null; tajwidHukum: number | null } | null
}) {
  const id = `breakdown-${a.key}`
  const notes = bind(a.notesField)
  const combined = tajwid ? combineTajwid(tajwid.tajwidMakhraj, tajwid.tajwidHukum) : null

  return (
    <div className="space-y-2 p-3 md:p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p id={`${id}-judul`} className="pt-2 font-semibold">
          {a.label}
          {tajwid && combined !== null && (
            <span className="ml-2 text-sm font-normal text-redup">
              gabungan <span className="font-semibold text-tautan tabular-nums">{combined}</span>
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          {a.score === 'own' && <NilaiAspek id={`${id}-nilai`} label="Nilai" {...bind(a.scoreField)} />}
          {a.score === 'tajwid' &&
            TAJWID_SCORES.map((t) => (
              <NilaiAspek key={t.field} id={`${id}-${t.field}`} label={t.label} {...bind(t.field)} />
            ))}
          {a.score === 'none' && <p className="pt-2 text-xs text-redup">tanpa nilai · catatan saja</p>}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-catatan`} className="sr-only">
          Catatan {a.label}
        </label>
        <textarea
          id={`${id}-catatan`}
          rows={2}
          placeholder={a.placeholder}
          maxLength={ASPECT_NOTES_MAX + 100}
          value={notes.value}
          onChange={notes.onChange}
          onBlur={notes.onBlur}
          aria-invalid={notes.error ? true : undefined}
          aria-describedby={notes.error ? `${id}-catatan-error` : undefined}
          className={`block w-full rounded-lg border bg-kartu px-3 py-2 text-base md:text-sm ${
            notes.error ? 'border-emas' : 'border-garis-kuat focus:border-aksen'
          }`}
        />
        {notes.error && <Pesan id={`${id}-catatan-error`}>{notes.error}</Pesan>}
      </div>
    </div>
  )
}

function NilaiAspek({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (e: { target: { value: string } }) => void
  onBlur: () => void
  error: string | null
}) {
  const parsed = validateOptionalScore(value, label)
  const hint = parsed.ok && parsed.value !== null ? scoreLabel(parsed.value) : null
  return (
    <div className="max-w-56">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="text-sm text-redup">
          {label}
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="next"
          autoComplete="off"
          placeholder={`${SCORE_MIN}–${SCORE_MAX}`}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`h-11 w-20 rounded-lg border bg-kartu px-2 text-right text-base font-semibold tabular-nums md:h-9 md:text-sm ${
            error ? 'border-emas focus:border-emas' : 'border-garis-kuat focus:border-aksen'
          }`}
        />
        {hint && (
          <span
            id={`${id}-hint`}
            className={`rounded px-2 py-0.5 text-xs font-medium text-teks ${
              hint.tone === 'good' ? 'bg-info' : hint.tone === 'ok' ? 'bg-sorot' : 'bg-waspada'
            }`}
          >
            {hint.text}
          </span>
        )}
      </div>
      {error && <Pesan id={`${id}-error`}>{error}</Pesan>}
    </div>
  )
}

function Pesan({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1 text-xs font-medium text-teks">
      <Ikon nama="peringatan" className="mr-1 h-3.5 w-3.5 -translate-y-px text-emas" />
      {children}
    </p>
  )
}
