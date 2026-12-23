// Bagian "Breakdown" di form Catat Setoran: nilai & catatan per aspek (Ziyadah, Murojaah, Tajwid,
// Tahsin, Bahasa Arab, Persiapan Ulangan). Guru bebas memilih aspek mana pun, satu atau beberapa;
// hanya aspek yang dipilih yang menampilkan isian. Materi & Nilai Harian (bacaan, hafalan) diisi di
// dalam aspek Ziyadah (Hafalan Baru) lewat `ziyadahContent` dari induk; tanpa Ziyadah, materi & nilai
// Qur'an tidak diisi. Semua ikut tersimpan bersama setoran dalam satu kali "Simpan & Lanjut".
// Nilai Tajwid diisi lewat makhraj & hukum bacaan. Aspek terpilih disimpan induk (halaman Catat Setoran).
import { useState } from 'react'
import type { ReactNode } from 'react'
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

/** Pertemuan khusus Bahasa Arab: hanya aspek Bahasa Arab yang dipilih (catatan bacaan disembunyikan). */
export function isArabicOnlySelection(selected: ReadonlySet<AspectKey>): boolean {
  return selected.size === 1 && selected.has('arabic')
}

/** Validasi bagian ini di browser (aturan sama dengan server). */
export function checkBreakdown(v: BreakdownValues, selected: ReadonlySet<AspectKey>) {
  const errors: SessionFieldErrors = {}
  let pickError: string | null = null
  if (selected.size === 0) {
    pickError = 'Pilih minimal satu aspek.'
  } else if (!selected.has('ziyadah')) {
    // Tanpa Ziyadah tidak ada materi & nilai harian, jadi aspek terpilih harus berisi sesuatu
    // (server menolak setoran "hadir" yang kosong sama sekali).
    const shown = ASPECTS.filter((a) => selected.has(a.key))
    if (!shown.some((a) => aspectFields(a).some((f) => v[f].trim()))) {
      const first = shown[0]
      errors[first.notesField] =
        first.score === 'none' ? `Catatan ${first.label} wajib diisi.` : `Isi nilai atau catatan ${first.label}.`
    }
  }
  const value: Partial<Record<Key, number | string | null>> = {}

  function score(field: Key, label: string) {
    const r = validateOptionalScore(v[field], label)
    if (!r.ok) errors[field] = r.error
    value[field] = r.ok ? r.value : null
  }

  for (const t of TAJWID_SCORES) score(t.field, t.errorLabel)
  for (const a of ASPECTS) {
    // Nilai Ziyadah tidak diisi di sini: induk mengisinya dari Nilai Hafalan (Nilai Harian).
    if (a.scoreField && a.key !== 'ziyadah') score(a.scoreField, `Nilai ${a.label}`)
    else if (a.scoreField) value[a.scoreField] = null
    const notes = v[a.notesField].trim()
    if (notes.length > ASPECT_NOTES_MAX) errors[a.notesField] ??= `Catatan ${a.label} maksimal ${ASPECT_NOTES_MAX} karakter.`
    value[a.notesField] = notes || null
  }
  return {
    ok: Object.keys(errors).length === 0 && pickError === null,
    errors,
    pickError,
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
  ziyadahContent,
  murojaahContent,
}: {
  /** Isian Materi & Nilai Harian, tampil di dalam aspek Ziyadah saat aspek itu dipilih. */
  ziyadahContent: ReactNode
  /** Isian materi yang diulang, tampil di dalam aspek Murojaah. */
  murojaahContent: ReactNode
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
  const shown = ASPECTS.filter((a) => selected.has(a.key))
  // Hafalan baru dan murojaah masing-masing punya tabel sendiri; aspek lain berbagi satu tabel.
  const groups = [
    { key: 'ziyadah', aspects: shown.filter((a) => a.key === 'ziyadah') },
    { key: 'murojaah', aspects: shown.filter((a) => a.key === 'murojaah') },
    { key: 'lainnya', aspects: shown.filter((a) => a.key !== 'ziyadah' && a.key !== 'murojaah') },
  ].filter((g) => g.aspects.length > 0)
  const pickError = showErrors ? check.pickError : null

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
      <p className="-mt-1 text-xs text-redup">
        Pilih aspek yang dipelajari hari ini, boleh lebih dari satu. Klik Ziyadah (Hafalan Baru) untuk mengisi
        materi dan nilai harian.
      </p>

      <div className="space-y-3">
          <div role="group" aria-label="Aspek yang dipelajari hari ini" className="flex flex-wrap gap-2">
            {ASPECTS.map((a, i) => {
              const on = selected.has(a.key)
              return (
                <button
                  key={a.key}
                  type="button"
                  aria-pressed={on}
                  aria-invalid={pickError && i === 0 ? true : undefined}
                  aria-describedby={pickError ? 'breakdown-pilih-error' : undefined}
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
          {pickError && <Pesan id="breakdown-pilih-error">{pickError}</Pesan>}

          {shown.length === 0 ? (
            <p className="text-xs text-redup">Pilih satu atau beberapa aspek di atas untuk mengisi nilai dan catatannya.</p>
          ) : (
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.key} className="divide-y divide-garis rounded-lg border border-garis">
                  {g.aspects.map((a) => (
                    <AspekBaris
                      key={a.key}
                      aspect={a}
                      bind={bind}
                      tajwid={a.key === 'tajwid' ? check.value : null}
                      extra={a.key === 'ziyadah' ? ziyadahContent : a.key === 'murojaah' ? murojaahContent : null}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {shown.length > 0 && !selected.has('ziyadah') && (
            <p className="pesan bg-sorot text-sm">
              <Ikon nama="mushaf" className="mt-px h-4 w-4" />
              <span>Tanpa Ziyadah, materi dan nilai harian tidak diisi. Cukup isi nilai atau catatan aspek di atas.</span>
            </p>
          )}
      </div>
    </fieldset>
  )
}

/** Kolom isian satu aspek di bagian ini (Tajwid: makhraj & hukum; Bahasa Arab & Ziyadah: catatan saja). */
function aspectFields(a: AspectDef): Key[] {
  const scores: Key[] =
    a.key === 'ziyadah'
      ? []
      : a.score === 'own'
        ? [a.scoreField]
        : a.score === 'tajwid'
          ? TAJWID_SCORES.map((t) => t.field)
          : []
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
  extra,
}: {
  aspect: AspectDef
  bind: Bind
  /** Isian tambahan di bawah judul aspek (Ziyadah: Materi & Nilai Harian; Murojaah: materi). */
  extra: ReactNode
  /** Nilai makhraj & hukum yang sudah divalidasi (hanya untuk baris Tajwid). */
  tajwid: { tajwidMakhraj: number | null; tajwidHukum: number | null } | null
}) {
  const id = `breakdown-${a.key}`
  const notes = bind(a.notesField)
  const combined = tajwid ? combineTajwid(tajwid.tajwidMakhraj, tajwid.tajwidHukum) : null

  return (
    <div role="group" aria-labelledby={`${id}-judul`} className="space-y-2 p-3 md:p-4">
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
          {a.score === 'own' && a.key !== 'ziyadah' && <NilaiAspek id={`${id}-nilai`} label="Nilai" {...bind(a.scoreField)} />}
          {a.score === 'tajwid' &&
            TAJWID_SCORES.map((t) => (
              <NilaiAspek key={t.field} id={`${id}-${t.field}`} label={t.label} {...bind(t.field)} />
            ))}
          {a.score === 'none' && <p className="pt-2 text-xs text-redup">tanpa nilai · catatan saja</p>}
        </div>
      </div>

      {extra && <div className="space-y-5 pb-2">{extra}</div>}

      <div>
        <label htmlFor={`${id}-catatan`} className={extra ? 'mb-1 block text-sm font-semibold' : 'sr-only'}>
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
