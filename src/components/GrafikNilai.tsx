// Grafik garis nilai bacaan, hafalan, dan tajwid — SVG langsung, tanpa pustaka.
// - GrafikTigaNilai: inti grafik (dipakai Progres Murid, Rekap Pertemuan & Rekap Bulanan).
// - GrafikNilai: perjalanan nilai per sesi di halaman progres (terlama → terbaru).
// Nilai null TIDAK pernah digambar sebagai 0: titiknya dilewati. Lebar mengikuti wadah
// (ResizeObserver), jadi pas di ponsel maupun desktop.
import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { ProgressSession } from '#/lib/progres'
import { formatTanggalSesi } from '#/lib/riwayat'

type SeriesKey = 'reading' | 'memorization' | 'tajwid'
type Marker = 'circle' | 'square' | 'diamond'
type TigaNilai = Record<SeriesKey, number | null>

/** Warna (token palet guru, ikut tema) & penanda tiap nilai — dipakai garis, titik, dan keterangan warna. */
export const SERI_NILAI: { key: SeriesKey; label: string; color: string; dash?: string; marker: Marker }[] = [
  { key: 'reading', label: 'Bacaan', color: 'var(--color-seri-bacaan)', marker: 'circle' }, // navy / krem (tema gelap)
  { key: 'memorization', label: 'Hafalan', color: 'var(--color-seri-hafalan)', dash: '7 4', marker: 'square' }, // biru
  { key: 'tajwid', label: 'Tajwid', color: 'var(--color-seri-tajwid)', dash: '2 3', marker: 'diamond' }, // emas / emas terang
]

const PAD = { top: 12, right: 14, bottom: 30, left: 34 }
const Y_TICKS = [0, 25, 50, 75, 100]

/** Satu posisi di sumbu X. */
export interface TitikGrafik extends TigaNilai {
  key: string
  /** Label sumbu X; `labelPendek` dipakai bila ruang sempit. */
  label: string
  labelPendek?: string
  /** Teks tooltip saat kolom ini disorot. */
  keterangan: string
}

export function GrafikTigaNilai({
  points,
  judul,
  ringkasan,
  posisi = 'tepi',
  putusDiCelah = false,
  onSelect,
}: {
  points: TitikGrafik[]
  judul: string
  ringkasan: string
  /** 'tepi': titik pertama/terakhir di tepi plot; 'tengah': slot tetap, titik di tengah slot (mis. Senin–Minggu). */
  posisi?: 'tepi' | 'tengah'
  /** true: garis diputus di posisi tanpa nilai; false: garis menyambung ke nilai berikutnya. */
  putusDiCelah?: boolean
  onSelect?: (key: string) => void
}) {
  const uid = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const width = useLebar(wrapRef, 640)
  const height = width < 480 ? 220 : 260
  const plotW = width - PAD.left - PAD.right
  const plotH = height - PAD.top - PAD.bottom
  const n = points.length

  const slotW = posisi === 'tengah' ? plotW / n : n === 1 ? plotW : plotW / (n - 1)
  const x = (i: number) =>
    posisi === 'tengah' ? PAD.left + (i + 0.5) * slotW : PAD.left + (n === 1 ? plotW / 2 : i * slotW)
  const y = (v: number) => PAD.top + plotH * (1 - v / 100)

  // Label dijarangkan agar tidak bertumpuk; posisi terakhir selalu berlabel.
  const pendek = points.some((p) => p.labelPendek) && plotW / n < 56
  const panjangLabel = Math.max(...points.map((p) => ((pendek ? p.labelPendek : p.label) ?? p.label).length))
  const maxLabels = Math.max(2, Math.floor(plotW / (panjangLabel * 6.5 + 12)))
  const step = Math.max(1, Math.ceil(n / maxLabels))
  const markerSize = n > 30 ? 2.5 : 3.5
  const anchor = (i: number) =>
    posisi === 'tengah' || n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'

  return (
    <div ref={wrapRef} className="w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${uid}-judul ${uid}-ket`}
        className="block max-w-full select-none"
      >
        <title id={`${uid}-judul`}>{judul}</title>
        <desc id={`${uid}-ket`}>{ringkasan}</desc>

        {/* Garis bantu & label sumbu Y */}
        {Y_TICKS.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(t)}
              y2={y(t)}
              style={{ stroke: t === 0 ? 'var(--color-garis-kuat)' : 'var(--color-garis)' }}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" style={{ fill: 'var(--color-redup)' }}>
              {t}
            </text>
          </g>
        ))}

        {/* Label sumbu X */}
        {points.map((p, i) =>
          (n - 1 - i) % step === 0 ? (
            <text key={p.key} x={x(i)} y={height - PAD.bottom + 18} textAnchor={anchor(i)} fontSize="11" style={{ fill: 'var(--color-redup)' }}>
              {pendek ? (p.labelPendek ?? p.label) : p.label}
            </text>
          ) : null,
        )}

        {/* Garis tiap nilai; posisi tanpa nilai dilewati (tidak pernah dianggap 0) */}
        {SERI_NILAI.map((seri) => {
          const pts = points
            .map((p, i) => ({ i, v: p[seri.key] }))
            .filter((p): p is { i: number; v: number } => p.v !== null)
          const d = pts
            .map((p, k) => {
              const putus = k === 0 || (putusDiCelah && p.i !== pts[k - 1].i + 1)
              return `${putus ? 'M' : 'L'}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`
            })
            .join(' ')
          return (
            <g key={seri.key}>
              {pts.length > 1 && (
                <path
                  d={d}
                  fill="none"
                  stroke={seri.color}
                  strokeWidth={2.25}
                  strokeDasharray={seri.dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {pts.map((p) => (
                <Penanda key={p.i} marker={seri.marker} cx={x(p.i)} cy={y(p.v)} r={markerSize} color={seri.color} />
              ))}
            </g>
          )
        })}

        {/* Area sorot/klik per posisi: tooltip bawaan browser (+ buka detail bila onSelect) */}
        {points.map((p, i) => {
          const kiri = Math.max(PAD.left, x(i) - slotW / 2)
          const kanan = Math.min(width - PAD.right, x(i) + slotW / 2)
          return (
            <rect
              key={p.key}
              x={kiri}
              y={PAD.top}
              width={kanan - kiri}
              height={plotH}
              fill="transparent"
              className={onSelect ? 'cursor-pointer hover:fill-aksen/5' : undefined}
              onClick={onSelect ? () => onSelect(p.key) : undefined}
            >
              <title>{p.keterangan}</title>
            </rect>
          )
        })}
      </svg>
    </div>
  )
}

const ringkasNilai = (v: TigaNilai) =>
  SERI_NILAI.map((seri) => `${seri.label} ${v[seri.key] ?? 'belum diisi'}`).join(', ')

/** Sesi yang masuk grafik progres: punya nilai dan bukan alpha (sama dengan aturan status). */
export function sesiGrafik(sessions: ProgressSession[]): ProgressSession[] {
  return sessions.filter((s) => s.attendance !== 'alpha' && s.score !== null).reverse() // terlama → terbaru
}

/** Perjalanan nilai per sesi (halaman Progres Murid). */
export function GrafikNilai({
  sessions,
  onSelect,
}: {
  /** Sudah urut terlama → terbaru (lihat sesiGrafik), minimal 2. */
  sessions: ProgressSession[]
  /** Dipanggil saat kolom satu sesi di grafik diklik. */
  onSelect?: (id: string) => void
}) {
  const n = sessions.length
  const multiYear = n > 0 && sessions[0].sessionDate.slice(0, 4) !== sessions[n - 1].sessionDate.slice(0, 4)
  const tglPendek = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      ...(multiYear ? { year: '2-digit' as const } : {}),
    })
  return (
    <GrafikTigaNilai
      points={sessions.map((s) => ({
        key: s.id,
        label: tglPendek(s.sessionDate),
        keterangan: `${formatTanggalSesi(s.sessionDate, 'short')}: ${ringkasNilai(s)}`,
        reading: s.reading,
        memorization: s.memorization,
        tajwid: s.tajwid,
      }))}
      judul="Grafik nilai bacaan, hafalan, dan tajwid per sesi"
      ringkasan={`${n} sesi dari ${formatTanggalSesi(sessions[0].sessionDate, 'short')} sampai ${formatTanggalSesi(
        sessions[n - 1].sessionDate,
        'short',
      )}. Sesi terakhir: ${ringkasNilai(sessions[n - 1])}.`}
      onSelect={onSelect}
    />
  )
}

/** Keterangan warna: contoh garis + penanda + nama nilai. */
export function KeteranganWarna({ sessions }: { sessions: TigaNilai[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Keterangan warna grafik">
      {SERI_NILAI.map((seri) => {
        const kosong = sessions.every((s) => s[seri.key] === null)
        return (
          <li key={seri.key} className="inline-flex items-center gap-1.5">
            <svg width="28" height="12" aria-hidden="true" className="shrink-0">
              <line
                x1="1"
                x2="27"
                y1="6"
                y2="6"
                stroke={seri.color}
                strokeWidth="2.25"
                strokeDasharray={seri.dash}
                strokeLinecap="round"
              />
              <Penanda marker={seri.marker} cx={14} cy={6} r={3.5} color={seri.color} />
            </svg>
            <span className="font-medium text-teks">
              {seri.label}
            </span>
            {kosong && <span className="text-xs text-redup">(belum ada nilai)</span>}
          </li>
        )
      })}
    </ul>
  )
}

function Penanda({ marker, cx, cy, r, color }: { marker: Marker; cx: number; cy: number; r: number; color: string }) {
  // Garis tepi penanda = warna latar kartu (putih; ikut tema gelap).
  const common = { fill: color, style: { stroke: 'var(--color-kartu)' }, strokeWidth: 1.25 }
  if (marker === 'square') return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} {...common} />
  if (marker === 'diamond') {
    const k = r * 1.3
    return <polygon points={`${cx},${cy - k} ${cx + k},${cy} ${cx},${cy + k} ${cx - k},${cy}`} {...common} />
  }
  return <circle cx={cx} cy={cy} r={r} {...common} />
}

/** Lebar elemen (px), mengikuti perubahan ukuran layar. */
function useLebar(ref: RefObject<HTMLElement | null>, awal: number) {
  const [w, setW] = useState(awal)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Lebar 0 (elemen sesaat tersembunyi/dilepas) diabaikan agar grafik tidak menciut.
    const ukur = () => {
      if (el.clientWidth > 0) setW(Math.max(220, Math.floor(el.clientWidth)))
    }
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}
