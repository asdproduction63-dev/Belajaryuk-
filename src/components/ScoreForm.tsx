import { useId, useState } from 'react'
import { SCORE_MAX, SCORE_MIN, scoreLabel, validateScore } from '#/lib/score'

const SCORE_PRESETS = [60, 70, 80, 90, 100]

export interface ScoreValues {
  reading: string
  memorization: string
}

interface ScoreFormProps {
  values: ScoreValues
  onChange: (values: ScoreValues) => void
  /** Paksa tampilkan error (mis. setelah guru menekan Simpan). */
  showErrors: boolean
}

/** Form nilai bacaan & hafalan: input angka + tombol cepat, dengan validasi 0–100. */
export function ScoreForm({ values, onChange, showErrors }: ScoreFormProps) {
  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold text-slate-600">2. Isi Nilai Harian</h2>
      <ScoreField
        label="Nilai Bacaan"
        value={values.reading}
        onChange={(reading) => onChange({ ...values, reading })}
        showErrors={showErrors}
      />
      <ScoreField
        label="Nilai Hafalan"
        value={values.memorization}
        onChange={(memorization) => onChange({ ...values, memorization })}
        showErrors={showErrors}
      />
    </div>
  )
}

function ScoreField({
  label,
  value,
  onChange,
  showErrors,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  showErrors: boolean
}) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const result = validateScore(value)
  const error = !result.ok && (touched || showErrors) ? result.error : null
  const hint = result.ok ? scoreLabel(result.value) : null

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm">
          {label}
          {hint && (
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
                hint.tone === 'good'
                  ? 'bg-emerald-100 text-emerald-700'
                  : hint.tone === 'ok'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-rose-100 text-rose-700'
              }`}
            >
              {hint.text}
            </span>
          )}
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={`${SCORE_MIN}–${SCORE_MAX}`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={`w-20 shrink-0 rounded-lg border px-2 py-1 text-right text-sm outline-none ${
            error ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-emerald-500'
          }`}
        />
      </div>
      <div className="flex gap-1.5 md:gap-2">
        {SCORE_PRESETS.map((p) => {
          const active = result.ok && result.value === p
          return (
            <button
              key={p}
              type="button"
              onClick={() => {
                onChange(String(p))
                setTouched(true)
              }}
              className={`min-w-0 flex-1 rounded-lg border py-2.5 text-sm font-medium md:py-2 ${
                active
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-slate-200 hover:border-emerald-300'
              }`}
            >
              {p}
            </button>
          )
        })}
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  )
}
