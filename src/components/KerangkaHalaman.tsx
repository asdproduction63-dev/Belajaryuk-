// Kerangka (skeleton) saat pindah halaman dan data belum siap. Bentuknya mengikuti tata letak
// halaman tujuan (judul asli + blok abu yang menempati posisi isi), jadi saat data tiba isinya
// tidak meloncat. Hanya muncul bila memuat lebih lama dari defaultPendingMs (lihat router.tsx);
// halaman yang sudah dimuat lebih dulu (kursor diarahkan ke menu) langsung tampil tanpa kerangka.
import type { ReactNode } from 'react'
import { PageHeader } from '#/components/PageHeader'

export type VarianKerangka = 'setoran' | 'daftar' | 'rekap' | 'detail' | 'profil' | 'form' | 'pengaturan' | 'laporan'

/** Blok abu berdenyut pelan. Lebar/tinggi diatur lewat className. */
function B({ className = '' }: { className?: string }) {
  return <span className={`kerangka block ${className}`} />
}

const Kartu = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-lg border border-garis bg-kartu p-4 md:px-5 ${className}`}>{children}</div>
)

/** Baris daftar: lingkaran inisial + dua garis teks + angka di kanan. */
function Baris({ n }: { n: number }) {
  const lebar = ['w-40', 'w-32', 'w-48', 'w-36', 'w-28', 'w-44']
  return (
    <ul className="divide-y divide-garis rounded-lg border border-garis bg-kartu">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <B className="h-9 w-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <B className={`h-4 max-w-full ${lebar[i % lebar.length]}`} />
            <B className="h-3 w-24" />
          </div>
          <B className="h-6 w-10 shrink-0" />
        </li>
      ))}
    </ul>
  )
}

function Isian({ n }: { n: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="space-y-2">
          <B className="h-4 w-28" />
          <B className="h-10 w-full" />
        </div>
      ))}
    </div>
  )
}

function Ringkasan() {
  return (
    <Kartu>
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <B className="h-3 w-16" />
            <B className="h-8 w-14" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-garis pt-4 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <B key={i} className="h-12" />
        ))}
      </div>
    </Kartu>
  )
}

function Isi({ varian }: { varian: VarianKerangka }) {
  switch (varian) {
    case 'setoran':
      return (
        <div className="grid gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
          <div className="space-y-3">
            <B className="h-10 w-full" />
            <Baris n={6} />
          </div>
          <Kartu className="space-y-5">
            <B className="h-6 w-44" />
            <Isian n={3} />
            <B className="h-11 w-full sm:w-40" />
          </Kartu>
        </div>
      )
    case 'daftar':
      return (
        <div className="space-y-4">
          <div className="flex gap-2">
            <B className="h-10 flex-1" />
            <B className="h-10 w-32" />
          </div>
          <Baris n={7} />
        </div>
      )
    case 'rekap':
      return (
        <div className="space-y-4">
          <Kartu>
            <B className="h-4 w-24" />
            <B className="mt-2 h-10 w-full sm:w-72" />
          </Kartu>
          <Ringkasan />
          <B className="mt-2 h-5 w-40" />
          <Baris n={4} />
        </div>
      )
    case 'detail':
    case 'profil':
      return (
        <div className="space-y-4">
          <Kartu className="space-y-3">
            <B className="h-5 w-52" />
            <B className="h-4 w-72 max-w-full" />
            <B className="h-4 w-60 max-w-full" />
          </Kartu>
          <Kartu>
            <B className="h-5 w-36" />
            <B className="mt-4 h-48 w-full" />
          </Kartu>
          <Baris n={3} />
        </div>
      )
    case 'form':
      return (
        <Kartu className="space-y-6">
          <Isian n={4} />
          <B className="h-11 w-full sm:w-40" />
        </Kartu>
      )
    case 'pengaturan':
      return (
        <div className="space-y-4">
          <Kartu className="space-y-4">
            <B className="h-6 w-24" />
            <div className="flex gap-2">
              <B className="h-10 flex-1" />
              <B className="h-10 w-24" />
            </div>
            <div className="flex justify-between border-t border-garis pt-3">
              <B className="h-4 w-32" />
              <B className="h-11 w-36" />
            </div>
          </Kartu>
          <Kartu className="space-y-3">
            <B className="h-6 w-56" />
            <div className="flex justify-between">
              <B className="h-4 w-48" />
              <B className="h-10 w-36" />
            </div>
          </Kartu>
        </div>
      )
    case 'laporan':
      return (
        <Kartu className="space-y-5 p-6 md:p-8">
          <B className="mx-auto h-7 w-64 max-w-full" />
          <B className="mx-auto h-4 w-40" />
          <Ringkasan />
          {[0, 1, 2, 3, 4].map((i) => (
            <B key={i} className="h-8 w-full" />
          ))}
        </Kartu>
      )
  }
}

// Lebar isi sama dengan <main> halaman aslinya.
const LEBAR: Record<VarianKerangka, string> = {
  setoran: 'max-w-5xl',
  daftar: 'max-w-5xl',
  rekap: 'max-w-5xl',
  detail: 'max-w-5xl',
  profil: 'max-w-xl',
  form: 'max-w-xl',
  pengaturan: 'max-w-3xl',
  laporan: 'max-w-3xl',
}

export function KerangkaHalaman({ judul, varian }: { judul: string; varian: VarianKerangka }) {
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title={judul} />
      <main aria-busy="true" className={`mx-auto ${LEBAR[varian]} px-4 py-4 md:py-6`}>
        <p role="status" className="sr-only">
          Memuat {judul}…
        </p>
        <div aria-hidden="true">
          <Isi varian={varian} />
        </div>
      </main>
    </div>
  )
}
