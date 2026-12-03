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
      <h2 className="langkah"><span className="langkah-no">3.</span> Isi Nilai Harian</h2>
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
              className={`ml-2 rounded px-2 py-0.5 text-xs font-medium ${
                hint.tone === 'good'
                  ? 'bg-info text-teks'
                  : hint.tone === 'ok'
                    ? 'bg-sorot text-teks'
                    : 'bg-waspada text-teks'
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
          pattern="[0-9]*"
          enterKeyHint="next"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={`${SCORE_MIN}–${SCORE_MAX}`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={`h-12 w-24 shrink-0 rounded-lg border bg-kartu px-3 text-right text-lg font-semibold tabular-nums md:h-auto md:w-20 md:px-2 md:py-1 md:text-sm md:font-normal ${
            error ? 'border-emas focus:border-emas' : 'border-garis-kuat focus:border-aksen'
          }`}
        />
      </div>
      <div className="grid grid-cols-5 gap-1.5 md:flex md:gap-2">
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
              className={`min-h-12 min-w-0 flex-1 rounded-lg border text-base font-medium md:min-h-0 md:py-2 md:text-sm ${
                active
                  ? 'border-aksen bg-aksen text-aksen-teks'
                  : 'border-garis hover:border-garis-kuat'
              }`}
            >
              {p}
            </button>
          )
        })}
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-teks">
          {error}
        </p>
      )}
    </div>
  )
}
