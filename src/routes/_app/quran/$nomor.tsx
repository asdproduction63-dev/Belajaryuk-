// /quran/:nomor — baca satu surah: teks Arab, latin, terjemahan, dan audio per ayat (equran.id).
// ?ayat=N → langsung bergulir ke ayat itu dan menandainya (dipakai tautan dari form setoran).
// Pilihan qari & tampil/sembunyi latin/terjemahan disimpan di perangkat (localStorage).
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Ikon } from '#/components/Ikon'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { PageHeader } from '#/components/PageHeader'
import { GagalMuatQuran } from '#/components/GagalMuatQuran'
import { QARI, QARI_BAWAAN, angkaArab, muatSurah } from '#/lib/quran'
import { seo } from '#/lib/seo'
import type { Ayat } from '#/lib/quran'

export const Route = createFileRoute('/_app/quran/$nomor')({
  validateSearch: (s: Record<string, unknown>): { ayat?: number } => {
    const n = Number(s.ayat)
    return Number.isInteger(n) && n > 0 ? { ayat: n } : {}
  },
  loader: async ({ params }) => {
    const p = muatSurah(Number(params.nomor))
    if (!p) throw notFound()
    return p
  },
  staleTime: Infinity,
  head: ({ loaderData }) => ({ meta: seo({ judul: loaderData ? `${loaderData.namaLatin} · Al-Qur'an` : "Al-Qur'an" }) }),
  pendingComponent: () => <KerangkaHalaman judul="Al-Qur'an" varian="detail" />,
  errorComponent: ({ error, reset }) => <GagalMuatQuran judul="Al-Qur'an" error={error} reset={reset} />,
  notFoundComponent: () => (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Surah tidak ditemukan" crumb={{ to: '/quran', label: "Al-Qur'an" }} />
      <main className="mx-auto max-w-3xl px-4 py-6 text-sm text-redup">Nomor surah harus 1–114.</main>
    </div>
  ),
  // key: komponen dibuat ulang saat pindah surah, jadi audio & status ikut berhenti.
  component: function SurahRoute() {
    const { nomor } = Route.useParams()
    return <SurahPage key={nomor} />
  },
})

const BISMILLAH = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ'

/** Pilihan tersimpan di perangkat; dibaca setelah tampil agar tidak beda dengan hasil server. */
function useSimpanan<T extends string>(kunci: string, bawaan: T): [T, (v: T) => void] {
  const [nilai, setNilai] = useState<T>(bawaan)
  useEffect(() => {
    try {
      const v = localStorage.getItem(kunci)
      if (v !== null) setNilai(v as T)
    } catch {
      /* penyimpanan diblokir: pakai bawaan */
    }
  }, [kunci])
  const ubah = (v: T) => {
    setNilai(v)
    try {
      localStorage.setItem(kunci, v)
    } catch {
      /* abaikan */
    }
  }
  return [nilai, ubah]
}

function SurahPage() {
  const surah = Route.useLoaderData()
  const { ayat: ayatTuju } = Route.useSearch()
  const [qari, setQari] = useSimpanan<string>('quran:qari', QARI_BAWAAN)
  const [latin, setLatin] = useSimpanan<'ya' | 'tidak'>('quran:latin', 'ya')
  const [terjemah, setTerjemah] = useSimpanan<'ya' | 'tidak'>('quran:terjemah', 'ya')

  const audioRef = useRef<HTMLAudioElement>(null)
  const [diputar, setDiputar] = useState<number | null>(null) // nomor ayat yang sedang/terakhir diputar
  const [jalan, setJalan] = useState(false) // sedang berbunyi
  const [berlanjut, setBerlanjut] = useState(false) // mode "putar semua"
  const [galatAudio, setGalatAudio] = useState<string | null>(null)
  const [keAyat, setKeAyat] = useState('')
  const [sorot, setSorot] = useState<number | null>(ayatTuju ?? null)

  const bisaBismillah = surah.nomor !== 1 && surah.nomor !== 9

  function gulirKe(n: number, halus = true) {
    document.getElementById(`ayat-${n}`)?.scrollIntoView({ behavior: halus ? 'smooth' : 'auto', block: 'center' })
  }

  // Tautan ?ayat=N: gulir ke ayat itu sekali saat halaman dibuka.
  useEffect(() => {
    if (ayatTuju && ayatTuju <= surah.jumlahAyat) gulirKe(ayatTuju, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function putar(a: Ayat, lanjut: boolean) {
    const el = audioRef.current
    const url = a.audio[qari] ?? a.audio[QARI_BAWAAN]
    if (!el || !url) return
    setGalatAudio(null)
    setDiputar(a.nomorAyat)
    setBerlanjut(lanjut)
    setSorot(a.nomorAyat)
    el.src = url
    el.play().catch(() => {
      setJalan(false)
      setGalatAudio('Audio tidak bisa diputar. Periksa koneksi internet lalu coba lagi.')
    })
    if (lanjut) gulirKe(a.nomorAyat)
  }

  function jeda() {
    audioRef.current?.pause()
  }

  function tombolAyat(a: Ayat) {
    if (diputar === a.nomorAyat && jalan) jeda()
    else if (diputar === a.nomorAyat && audioRef.current?.src) void audioRef.current.play()
    else putar(a, false)
  }

  function putarSemua() {
    if (jalan && berlanjut) return jeda()
    const mulai = diputar && berlanjut ? surah.ayat.find((a) => a.nomorAyat === diputar) : surah.ayat[0]
    if (mulai && diputar === mulai.nomorAyat && audioRef.current?.src) {
      void audioRef.current.play()
      return
    }
    putar(mulai ?? surah.ayat[0], true)
  }

  function selesaiSatuAyat() {
    setJalan(false)
    if (!berlanjut || diputar === null) return
    const berikut = surah.ayat.find((a) => a.nomorAyat === diputar + 1)
    if (berikut) putar(berikut, true)
    else setBerlanjut(false)
  }

  // Qari diganti saat berbunyi: hentikan supaya ayat berikutnya memakai suara yang baru.
  useEffect(() => {
    if (audioRef.current && !audioRef.current.paused) audioRef.current.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qari])

  function lompat(e: FormEvent) {
    e.preventDefault()
    const n = Number(keAyat)
    if (!Number.isInteger(n) || n < 1 || n > surah.jumlahAyat) return
    setSorot(n)
    gulirKe(n)
  }

  const nomorKeAyat = Number(keAyat)
  const keAyatSalah = keAyat !== '' && (!Number.isInteger(nomorKeAyat) || nomorKeAyat < 1 || nomorKeAyat > surah.jumlahAyat)

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title={`${surah.nomor}. ${surah.namaLatin}`} crumb={{ to: '/quran', label: "Al-Qur'an" }} />

      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-8 pt-4 md:pt-6">
        {/* Identitas surah */}
        <section className="rounded-lg border border-garis bg-kartu p-4 text-center md:p-6">
          <p lang="ar" dir="rtl" className="font-arab text-4xl leading-normal text-judul">
            {surah.nama}
          </p>
          <p className="mt-1 text-sm text-redup">
            {surah.arti} · {surah.tempatTurun} · {surah.jumlahAyat} ayat
          </p>
          {surah.deskripsi && (
            <details className="mt-3 text-left">
              <summary className="cursor-pointer text-center text-sm font-semibold text-tautan">Tentang surah ini</summary>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{surah.deskripsi}</p>
            </details>
          )}
        </section>

        {/* Kendali: putar semua, qari, tampilan, lompat ke ayat */}
        <section
          aria-label="Pengaturan bacaan"
          className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-garis bg-latar/95 px-4 py-2.5 backdrop-blur md:static md:mx-0 md:rounded-lg md:border md:bg-kartu md:backdrop-blur-none"
        >
          <button
            type="button"
            onClick={putarSemua}
            aria-pressed={jalan && berlanjut}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-aksen px-3 py-2 text-sm font-semibold text-aksen-teks hover:bg-aksen-hover"
          >
            <Ikon nama={jalan && berlanjut ? 'jeda' : 'putar'} className="h-4 w-4" />
            {jalan && berlanjut ? 'Jeda' : diputar && berlanjut ? `Lanjutkan dari ayat ${diputar}` : 'Putar semua'}
          </button>

          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-redup">Qari</span>
            <select
              value={qari}
              onChange={(e) => setQari(e.target.value)}
              className="h-10 max-w-[12rem] rounded-md border border-garis-kuat bg-kartu px-2 text-sm"
            >
              {QARI.map((q) => (
                <option key={q.kode} value={q.kode}>
                  {q.nama}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={latin === 'ya'}
              onChange={(e) => setLatin(e.target.checked ? 'ya' : 'tidak')}
              className="size-4 accent-aksen"
            />
            Latin
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={terjemah === 'ya'}
              onChange={(e) => setTerjemah(e.target.checked ? 'ya' : 'tidak')}
              className="size-4 accent-aksen"
            />
            Terjemahan
          </label>

          <form onSubmit={lompat} className="inline-flex items-center gap-2 text-sm md:ml-auto">
            <label htmlFor="ke-ayat" className="text-redup">
              Ke ayat
            </label>
            <input
              id="ke-ayat"
              type="text"
              inputMode="numeric"
              value={keAyat}
              onChange={(e) => setKeAyat(e.target.value.replace(/\D/g, ''))}
              placeholder={`1–${surah.jumlahAyat}`}
              aria-invalid={keAyatSalah || undefined}
              className="h-10 w-20 rounded-md border border-garis-kuat bg-kartu px-2 text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-md px-3 font-semibold ring-1 ring-garis-kuat hover:bg-permukaan"
            >
              Buka
            </button>
          </form>
          {keAyatSalah && (
            <p role="alert" className="w-full text-xs">
              Surah {surah.namaLatin} hanya {surah.jumlahAyat} ayat.
            </p>
          )}
          {galatAudio && (
            <p role="alert" className="pesan w-full bg-waspada">
              <Ikon nama="peringatan" className="mt-px h-4 w-4" />
              <span>{galatAudio}</span>
            </p>
          )}
        </section>

        <audio
          ref={audioRef}
          preload="none"
          onPlay={() => setJalan(true)}
          onPause={() => setJalan(false)}
          onEnded={selesaiSatuAyat}
          onError={() => {
            if (!audioRef.current?.src) return
            setJalan(false)
            setBerlanjut(false)
            setGalatAudio('Audio ayat ini gagal dimuat. Coba qari lain atau periksa koneksi.')
          }}
        />

        {bisaBismillah && (
          <p lang="ar" dir="rtl" className="py-2 text-center font-arab text-3xl leading-loose text-judul">
            {BISMILLAH}
          </p>
        )}

        {/* Ayat */}
        <ol className="divide-y divide-garis overflow-hidden rounded-lg border border-garis bg-kartu">
          {surah.ayat.map((a) => {
            const aktif = diputar === a.nomorAyat
            return (
              <li
                key={a.nomorAyat}
                id={`ayat-${a.nomorAyat}`}
                className={`scroll-mt-24 px-4 py-5 md:px-6 ${sorot === a.nomorAyat ? 'bg-sorot/40' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="angka inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-permukaan px-2 font-serif text-sm font-semibold">
                    {surah.nomor}:{a.nomorAyat}
                  </span>
                  <button
                    type="button"
                    onClick={() => tombolAyat(a)}
                    aria-label={aktif && jalan ? `Jeda ayat ${a.nomorAyat}` : `Putar ayat ${a.nomorAyat}`}
                    aria-pressed={aktif && jalan}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-full ring-1 ${
                      aktif && jalan ? 'bg-aksen text-aksen-teks ring-aksen' : 'text-redup ring-garis-kuat hover:bg-permukaan hover:text-teks'
                    }`}
                  >
                    <Ikon nama={aktif && jalan ? 'jeda' : 'putar'} className="h-4 w-4" />
                  </button>
                </div>
                <p lang="ar" dir="rtl" className="mt-3 text-right font-arab text-[1.75rem] leading-[2.4] md:text-[2rem]">
                  {a.teksArab}
                  <span className="mr-2 inline-block text-emas" aria-label={`ayat ${a.nomorAyat}`}>
                    ﴿{angkaArab(a.nomorAyat)}﴾
                  </span>
                </p>
                {latin === 'ya' && <p className="mt-3 text-sm italic leading-relaxed text-tautan">{a.teksLatin}</p>}
                {terjemah === 'ya' && <p className="mt-2 leading-relaxed">{a.teksIndonesia}</p>}
              </li>
            )
          })}
        </ol>

        {/* Surah sebelum / sesudah */}
        <nav aria-label="Surah lain" className="flex flex-wrap justify-between gap-2 pt-2 text-sm">
          {surah.suratSebelumnya ? (
            <Link
              to="/quran/$nomor"
              params={{ nomor: String(surah.suratSebelumnya.nomor) }}
              className="inline-flex items-center gap-1 rounded-md px-3 py-2 font-semibold ring-1 ring-garis-kuat hover:bg-permukaan"
            >
              <Ikon nama="kiri" className="h-4 w-4" />
              {surah.suratSebelumnya.nomor}. {surah.suratSebelumnya.namaLatin}
            </Link>
          ) : (
            <span />
          )}
          {surah.suratSelanjutnya && (
            <Link
              to="/quran/$nomor"
              params={{ nomor: String(surah.suratSelanjutnya.nomor) }}
              className="inline-flex items-center gap-1 rounded-md px-3 py-2 font-semibold ring-1 ring-garis-kuat hover:bg-permukaan"
            >
              {surah.suratSelanjutnya.nomor}. {surah.suratSelanjutnya.namaLatin}
              <Ikon nama="kanan" className="h-4 w-4" />
            </Link>
          )}
        </nav>
      </main>
    </div>
  )
}
