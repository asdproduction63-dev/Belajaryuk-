// Komponen tampilan rekap per pertemuan, dipakai halaman Rekap Pertemuan & Rekap Bulanan:
// ringkasan nilai + kehadiran, grafik per pertemuan, dan daftar pertemuan (seperti baris buku setoran).
import { useState } from 'react'
import { GrafikTigaNilai, KeteranganWarna, SERI_NILAI } from '#/components/GrafikNilai'
import { Ikon } from '#/components/Ikon'
import { formatRataRata } from '#/lib/rekap'
import { formatSelisihNilai } from '#/lib/rekap-bulanan'
import { ringkasNilaiPertemuan } from '#/lib/pertemuan'
import type { Pertemuan, RingkasanPertemuan } from '#/lib/pertemuan'

const LABEL_SERI = Object.fromEntries(SERI_NILAI.map((s) => [s.key, s.label])) as Record<
  'reading' | 'memorization' | 'tajwid',
  string
>

/** "3 Desember 2026" (tanpa nama hari; hari ditulis terpisah). */
export function tanggalPanjang(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const ringkasPertemuan = (p: Pertemuan) => ringkasNilaiPertemuan(p, (k) => LABEL_SERI[k], formatRataRata)

/** Rata-rata tiga nilai + jumlah kehadiran per pertemuan. */
export function RingkasanNilai({ ringkasan, judulRataRata }: { ringkasan: RingkasanPertemuan; judulRataRata: string }) {
  const { averages, counts } = ringkasan
  return (
    <>
      <h3 className="mt-4 text-sm font-semibold text-redup">{judulRataRata}</h3>
      <dl className="mt-2 grid grid-cols-1 divide-y divide-garis border-y border-garis sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {SERI_NILAI.map((seri) => {
          const v = averages[seri.key]
          return (
            <div key={seri.key} className="flex flex-wrap items-baseline justify-between gap-x-3 py-3 sm:block sm:px-4 sm:first:pl-0">
              <dt className="flex items-center gap-2 text-sm text-redup">
                <span aria-hidden="true" className="penanda-warna" style={{ backgroundColor: seri.color }} />
                {seri.label}
              </dt>
              <dd className="angka text-right text-3xl sm:mt-1 sm:text-left md:text-4xl">
                {v === null ? <span className="text-redup">–</span> : formatRataRata(v)}
              </dd>
              {v === null && <dd className="w-full text-right text-xs leading-tight text-redup sm:text-left">belum ada nilai</dd>}
            </div>
          )
        })}
      </dl>

      <h3 className="mt-4 text-sm font-semibold text-redup">Kehadiran per pertemuan</h3>
      <dl className="mt-2 grid grid-cols-1 divide-y divide-garis sm:grid-cols-4 sm:gap-2 sm:divide-y-0">
        <Hitung label="Jumlah pertemuan" value={counts.meetings} latar="sm:bg-permukaan" penanda="bg-garis-kuat" />
        <Hitung label="Hadir" value={counts.hadir} latar="sm:bg-info" penanda="bg-biru-muda" />
        <Hitung label="Izin" value={counts.izin} latar="sm:bg-sorot" penanda="bg-emas-terang" />
        <Hitung label="Alpha" value={counts.alpha} latar="sm:bg-waspada" penanda="bg-teks" />
      </dl>
    </>
  )
}

/** Kotak jumlah: di ponsel baris dengan penanda warna kecil di depan label; di layar lebar kotak berwarna. */
function Hitung({ label, value, latar, penanda }: { label: string; value: number; latar: string; penanda: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-2.5 text-teks sm:block sm:rounded-lg sm:px-3 sm:py-3 ${latar}`}>
      <dt className="flex items-center gap-2 text-sm">
        <span aria-hidden="true" className={`penanda-warna sm:hidden ${penanda}`} />
        {label}
      </dt>
      <dd className="angka text-2xl sm:mt-0.5">{value}</dd>
    </div>
  )
}

/** Grafik nilai per pertemuan (sumbu datar = nomor pertemuan). Butuh minimal dua pertemuan bernilai. */
export function GrafikPertemuan({ meetings, judul, kosong }: { meetings: Pertemuan[]; judul: string; kosong: string }) {
  const bernilai = meetings.filter((m) => m.hasScores)
  if (bernilai.length < 2) {
    return <p className="mt-3 rounded-md bg-permukaan px-4 py-4 text-center text-sm text-redup">{kosong}</p>
  }
  return (
    <div className="mt-3">
      <div className="mb-2 flex justify-end">
        <KeteranganWarna sessions={meetings} />
      </div>
      <GrafikTigaNilai
        posisi="tengah"
        putusDiCelah
        judul={judul}
        ringkasan={meetings.map((m) => `Pertemuan ${m.number} (${m.day}, ${tanggalPanjang(m.date)}): ${ringkasPertemuan(m)}`).join('. ') + '.'}
        points={meetings.map((m) => ({
          key: m.date,
          label: `Pertemuan ${m.number}`,
          labelPendek: `${m.number}`,
          keterangan: `Pertemuan ${m.number}, ${m.day} ${tanggalPanjang(m.date)}: ${ringkasPertemuan(m)}`,
          reading: m.reading,
          memorization: m.memorization,
          tajwid: m.tajwid,
        }))}
      />
    </div>
  )
}

const LABEL_HADIR = { hadir: 'Hadir', izin: 'Izin', alpha: 'Alpha' } as const
const LATAR_HADIR = { hadir: 'bg-info', izin: 'bg-sorot', alpha: 'bg-waspada' } as const

/**
 * Daftar pertemuan, terbaru di atas. Untuk daftar panjang, tampil `awal` pertemuan dulu lalu
 * tombol "Tampilkan lebih banyak" (tanpa memuat ulang data).
 */
export function DaftarPertemuan({ meetings, awal = 15 }: { meetings: Pertemuan[]; awal?: number }) {
  const [jumlah, setJumlah] = useState(awal)
  const urut = [...meetings].reverse()
  const tampil = urut.slice(0, jumlah)
  const sisa = urut.length - tampil.length

  return (
    <>
      <ol className="mt-4 divide-y divide-garis border-y border-garis">
        {tampil.map((p) => (
          <ItemPertemuan key={p.date} p={p} />
        ))}
      </ol>
      {sisa > 0 && (
        <button
          type="button"
          onClick={() => setJumlah((n) => n + awal)}
          className="mt-3 w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-teks ring-1 ring-garis-kuat hover:bg-permukaan"
        >
          Tampilkan {Math.min(sisa, awal)} pertemuan sebelumnya
          <span className="font-normal text-redup"> (sisa {sisa})</span>
        </button>
      )}
    </>
  )
}

function ItemPertemuan({ p }: { p: Pertemuan }) {
  return (
    <li className="grid grid-cols-1 gap-x-6 gap-y-2 py-3.5 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,16rem)]">
      <div>
        <p className="font-serif text-lg font-semibold leading-tight">Pertemuan {p.number}</p>
        <p className="text-sm text-redup">
          {p.day}, {tanggalPanjang(p.date)}
        </p>
      </div>

      <div className="min-w-0 text-sm">
        {p.materials.length > 0 ? (
          <p className="break-words">{p.materials.join(' · ')}</p>
        ) : (
          <p className="text-redup">Tanpa materi tercatat</p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-redup">
          {p.attendance !== 'hadir' && (
            <span className={`rounded px-2 py-0.5 font-medium text-teks ${LATAR_HADIR[p.attendance]}`}>
              {LABEL_HADIR[p.attendance]}
            </span>
          )}
          {p.sessions > 1 && <span>{p.sessions} setoran digabung</span>}
        </p>
      </div>

      {p.hasScores ? (
        <dl className="grid grid-cols-3 gap-2">
          {SERI_NILAI.map((seri) => {
            const v = p[seri.key]
            const d = p.delta?.[seri.key] ?? null
            return (
              <div key={seri.key} className="min-w-0">
                <dt className="flex items-center gap-1.5 text-xs text-redup">
                  <span aria-hidden="true" className="penanda-warna" style={{ backgroundColor: seri.color }} />
                  {seri.label}
                </dt>
                <dd className="flex flex-wrap items-baseline gap-x-1.5">
                  <span className="angka text-lg">{v === null ? <span className="text-redup">–</span> : formatRataRata(v)}</span>
                  {d !== null && <PenandaArah selisih={d} />}
                </dd>
              </div>
            )
          })}
        </dl>
      ) : (
        <p className="self-center text-sm text-redup">
          {p.attendance === 'hadir' ? 'Belum dinilai' : 'Tidak dinilai'}
        </p>
      )}
    </li>
  )
}

/** Ikon naik / turun / tetap + selisih, dengan teks untuk pembaca layar. */
export function PenandaArah({ selisih }: { selisih: number }) {
  const [ikon, kata, warna] =
    selisih > 0
      ? (['naik', 'naik', 'text-teks'] as const)
      : selisih < 0
        ? (['turun', 'turun', 'text-teks'] as const)
        : (['tetap', 'tetap', 'text-redup'] as const)
  return (
    <span className={`text-xs font-semibold tabular-nums ${warna}`} title={`${kata} ${formatSelisihNilai(selisih)}`}>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        <Ikon nama={ikon} className={`h-3.5 w-3.5 ${selisih > 0 ? 'text-emas' : ''}`} /> {selisih === 0 ? '0' : formatSelisihNilai(selisih)}
      </span>
      <span className="sr-only">
        {kata}
        {selisih !== 0 && ` ${formatRataRata(Math.abs(selisih))}`}
      </span>
    </span>
  )
}
