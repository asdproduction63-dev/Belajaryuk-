import { JILID_OPTIONS, MUSHAF_PAGES, SURAHS, resolveMaterial } from '#/lib/materi'
import type { MaterialValue } from '#/lib/materi'
import type { MaterialType } from '#/lib/setoran'

const TABS: { value: MaterialType; label: string }[] = [
  { value: 'surah', label: 'Surah' },
  { value: 'jilid', label: 'Jilid' },
  { value: 'halaman', label: 'Halaman' },
]

interface MaterialPickerProps {
  value: MaterialValue
  onChange: (value: MaterialValue) => void
  showErrors: boolean
}

const inputCls =
  'w-full rounded-lg border border-garis-kuat bg-kartu px-3 py-2 text-sm focus:border-aksen'

/** Pemilih materi hari ini: surah + rentang ayat, jilid Iqro + halaman, atau halaman mushaf. */
export function MaterialPicker({ value, onChange, showErrors }: MaterialPickerProps) {
  const set = (patch: Partial<MaterialValue>) => onChange({ ...value, ...patch })
  const result = resolveMaterial(value)
  const surah = SURAHS.find((s) => s.number === value.surahNumber)

  return (
    <div className="space-y-3">
      <h2 className="langkah"><span className="langkah-no">3.</span> Pilih Materi</h2>

      <div role="tablist" aria-label="Jenis materi" className="flex w-full rounded-lg bg-permukaan p-1 sm:inline-flex sm:w-auto">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={value.type === t.value}
            onClick={() => set({ type: t.value })}
            className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition sm:flex-none ${
              value.type === t.value ? 'bg-kartu font-semibold text-teks ring-1 ring-garis-kuat' : 'text-redup hover:text-teks'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {value.type === 'surah' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_7rem]">
          <select
            value={value.surahNumber}
            onChange={(e) => set({ surahNumber: Number(e.target.value), ayatFrom: '', ayatTo: '' })}
            className={`${inputCls} min-w-0`}
            aria-label="Surah"
          >
            {SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.name} ({s.ayat} ayat)
              </option>
            ))}
          </select>
          <NumberInput
            label="Ayat dari"
            value={value.ayatFrom}
            onChange={(ayatFrom) => set({ ayatFrom })}
            placeholder="dari"
          />
          <NumberInput
            label="Ayat sampai"
            value={value.ayatTo}
            onChange={(ayatTo) => set({ ayatTo })}
            placeholder={surah ? `s/d ${surah.ayat}` : 's/d'}
          />
        </div>
      )}

      {value.type === 'jilid' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {JILID_OPTIONS.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => set({ jilid: j })}
                className={`rounded-lg border px-3 py-1.5 text-sm ${
                  value.jilid === j
                    ? 'border-aksen bg-aksen text-aksen-teks'
                    : 'border-garis hover:border-garis-kuat'
                }`}
              >
                {j}
              </button>
            ))}
          </div>
          <NumberInput
            label="Halaman jilid"
            value={value.jilidPage}
            onChange={(jilidPage) => set({ jilidPage })}
            placeholder="Halaman"
          />
        </div>
      )}

      {value.type === 'halaman' && (
        <div className="flex items-center gap-2">
          <NumberInput
            label="Halaman mushaf dari"
            value={value.mushafFrom}
            onChange={(mushafFrom) => set({ mushafFrom })}
            placeholder="Hal."
          />
          <span className="text-sm text-redup">–</span>
          <NumberInput
            label="Halaman mushaf sampai"
            value={value.mushafTo}
            onChange={(mushafTo) => set({ mushafTo })}
            placeholder={`s/d (maks ${MUSHAF_PAGES})`}
          />
        </div>
      )}

      {result.ok ? (
        <p className="text-xs text-redup">
          Tercatat sebagai: <span className="font-medium text-tautan">{result.detail}</span>
        </p>
      ) : (
        showErrors && (
          <p role="alert" className="text-xs text-teks">
            {result.error}
          </p>
        )
      )}
    </div>
  )
}

function NumberInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
      placeholder={placeholder}
      className={`${inputCls} min-w-0 sm:w-28`}
    />
  )
}
