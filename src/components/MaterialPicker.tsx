import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { JILID_OPTIONS, MUSHAF_PAGES, SURAHS, resolveMaterial } from '#/lib/materi'
import type { MaterialValue, Surah } from '#/lib/materi'
import type { MaterialType } from '#/lib/setoran'
import { Link } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'

/** Guru sudah mengetik angka di jenis materi yang aktif (dipakai agar error tampil langsung). */
export function sudahDiisi(v: MaterialValue): boolean {
  if (v.type === 'surah') return v.ayatFrom !== '' || v.ayatTo !== ''
  if (v.type === 'jilid') return v.jilidPage !== ''
  return v.mushafFrom !== '' || v.mushafTo !== ''
}

const TABS: { value: MaterialType; label: string }[] = [
  { value: 'surah', label: 'Surah' },
  { value: 'jilid', label: 'Jilid' },
  { value: 'halaman', label: 'Halaman' },
]

interface MaterialPickerProps {
  value: MaterialValue
  onChange: (value: MaterialValue) => void
  showErrors: boolean
  judul?: string
}

const inputCls =
  'w-full rounded-lg border border-garis-kuat bg-kartu px-3 py-2 text-sm focus:border-aksen'

/** Pemilih materi hari ini: surah + rentang ayat, jilid Iqro + halaman, atau halaman mushaf. */
export function MaterialPicker({ value, onChange, showErrors, judul = 'Pilih Materi' }: MaterialPickerProps) {
  const set = (patch: Partial<MaterialValue>) => onChange({ ...value, ...patch })
  const result = resolveMaterial(value)
  const surah = SURAHS.find((s) => s.number === value.surahNumber)

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{judul}</h3>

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
          <CariSurah
            value={value.surahNumber}
            onChange={(surahNumber) => set({ surahNumber, ayatFrom: '', ayatTo: '' })}
          />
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

      {value.type === 'surah' && surah && (
        // Tab baru: isian setoran di tab ini tetap utuh.
        <Link
          to="/quran/$nomor"
          params={{ nomor: String(surah.number) }}
          search={/^\d+$/.test(value.ayatFrom) ? { ayat: Number(value.ayatFrom) } : {}}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-tautan hover:underline"
        >
          <Ikon nama="mushaf" className="h-4 w-4" />
          Buka {surah.name}
          {/^\d+$/.test(value.ayatFrom) ? ` ayat ${value.ayatFrom}` : ''} di Al-Qur'an (tab baru)
        </Link>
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
        <>
          {result.ditukar && (
            <p role="status" className="pesan bg-sorot">
              <Ikon nama="peringatan" className="mt-px h-4 w-4 shrink-0" />
              <span>{result.ditukar}</span>
            </p>
          )}
          <p className="text-xs text-redup">
            Tercatat sebagai: <span className="font-medium text-tautan">{result.detail}</span>
          </p>
        </>
      ) : (
        // Kesalahan isian (mis. ayat melebihi jumlah ayat surah) langsung diberitahukan begitu guru
        // mulai mengetik, tidak menunggu tombol Simpan.
        (showErrors || sudahDiisi(value)) && (
          <p role="alert" className="pesan bg-waspada">
            <Ikon nama="peringatan" className="mt-px h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </p>
        )
      )}
    </div>
  )
}

/** Ringkas teks untuk pencarian: huruf kecil, tanpa tanda baca, huruf ganda dirapatkan
 *  (jadi "yaasin", "Ya-Sin", dan "yasin" sama-sama menemukan Yasin). */
const ringkas = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/(.)\1+/g, '$1')

const labelSurah = (s: Surah) => `${s.number}. ${s.name} (${s.ayat} ayat)`

/** Pilih surah dengan mengetik nama atau nomornya (combobox), bukan menggulir 114 pilihan. */
function CariSurah({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const idDaftar = useId()
  const daftarRef = useRef<HTMLUListElement>(null)
  const [cari, setCari] = useState<string | null>(null) // null = tidak sedang mencari
  const [aktif, setAktif] = useState(0)
  const terpilih = SURAHS.find((s) => s.number === value)

  const hasil = useMemo(() => {
    if (cari === null || cari.trim() === '') return SURAHS
    const q = ringkas(cari)
    // Nomor dicek dari ketikan asli: ringkas() merapatkan angka kembar ("11" → "1").
    const angka = cari.trim()
    if (/^\d+$/.test(angka)) return SURAHS.filter((s) => String(s.number).startsWith(angka))
    // Cocok di awal nama (tanpa "Al-", "An-", dst.) didahulukan.
    const tanpaSandang = (n: string) => ringkas(n.replace(/^(al|an|ar|as|asy|at|az|ad|ali)[-' ]/i, ''))
    const cocok = SURAHS.filter((s) => ringkas(s.name).includes(q))
    return [
      ...cocok.filter((s) => tanpaSandang(s.name).startsWith(q) || ringkas(s.name).startsWith(q)),
      ...cocok.filter((s) => !(tanpaSandang(s.name).startsWith(q) || ringkas(s.name).startsWith(q))),
    ]
  }, [cari])

  const terbuka = cari !== null
  const idOpsi = (i: number) => `${idDaftar}-${i}`

  useEffect(() => {
    if (!terbuka) return
    daftarRef.current?.querySelector(`[data-i="${aktif}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [aktif, terbuka])

  function pilih(s: Surah | undefined) {
    if (s) onChange(s.number)
    setCari(null)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!terbuka) {
        setCari('')
        setAktif(Math.max(0, SURAHS.findIndex((s) => s.number === value)))
        return
      }
      const arah = e.key === 'ArrowDown' ? 1 : -1
      setAktif((i) => Math.min(Math.max(i + arah, 0), Math.max(hasil.length - 1, 0)))
    } else if (e.key === 'Enter' && terbuka) {
      e.preventDefault()
      pilih(hasil[aktif])
    } else if (e.key === 'Escape' && terbuka) {
      e.preventDefault()
      setCari(null)
    }
  }

  return (
    <div className="relative min-w-0">
      <input
        type="text"
        role="combobox"
        aria-label="Surah (ketik nama atau nomor)"
        aria-expanded={terbuka}
        aria-controls={idDaftar}
        aria-autocomplete="list"
        aria-activedescendant={terbuka && hasil.length > 0 ? idOpsi(aktif) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Ketik nama atau nomor surah"
        value={cari ?? (terpilih ? labelSurah(terpilih) : '')}
        onFocus={(e) => {
          setCari('')
          setAktif(Math.max(0, SURAHS.findIndex((s) => s.number === value)))
          e.currentTarget.select()
        }}
        onChange={(e) => {
          setCari(e.target.value)
          setAktif(0)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setCari(null)}
        className={`${inputCls} min-w-0`}
      />
      {terbuka && (
        <ul
          ref={daftarRef}
          id={idDaftar}
          role="listbox"
          aria-label="Daftar surah"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-lg border border-garis-kuat bg-kartu py-1 shadow-lg"
        >
          {hasil.length === 0 ? (
            <li className="px-3 py-2 text-sm text-redup">Surah tidak ditemukan. Coba ejaan lain atau nomornya.</li>
          ) : (
            hasil.map((s, i) => (
              <li
                key={s.number}
                id={idOpsi(i)}
                data-i={i}
                role="option"
                aria-selected={s.number === value}
                // mousedown, bukan click: dijalankan sebelum input kehilangan fokus (onBlur menutup daftar).
                onMouseDown={(e) => {
                  e.preventDefault()
                  pilih(s)
                }}
                onMouseEnter={() => setAktif(i)}
                className={`flex cursor-pointer items-baseline gap-2 px-3 py-2 text-sm ${
                  i === aktif ? 'bg-permukaan' : ''
                } ${s.number === value ? 'font-semibold' : ''}`}
              >
                <span className="angka w-7 shrink-0 text-right text-redup">{s.number}.</span>
                <span className="min-w-0 flex-1">{s.name}</span>
                <span className="shrink-0 text-xs text-redup">{s.ayat} ayat</span>
              </li>
            ))
          )}
        </ul>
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
