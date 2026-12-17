// /pengaturan — Profil (nama tampilan, nomor WhatsApp untuk pemulihan kata sandi, + pilihan tema berupa ikon), Kelola Data & Cadangan.
// Data dari loadPengaturan (tabel settings, baris dibuat otomatis bila belum ada). Simpan lewat
// PUT /api/settings/profile & /api/settings/theme; unduh cadangan lewat GET /api/export, lalu
// POST /api/settings/backup mencatat "Cadangan terakhir".
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import type { NamaIkon } from '#/components/Ikon'
import { MemuatTertunda } from '#/components/TandaMemuat'
import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Field, SubmitButton } from '#/components/FormField'
import { Notice, PageHeader } from '#/components/PageHeader'
import { PengaturanApiError, loadPengaturan, simpanNamaTampilan, simpanTema, unduhCadangan } from '#/lib/pengaturan'
import {
  DISPLAY_NAME_MAX,
  THEMES,
  THEME_LABEL,
  normalizeDisplayName,
  validateDisplayName,
} from '#/lib/pengaturan-validation'
import type { Theme } from '#/lib/pengaturan-validation'
import { setTemaLokal } from '#/lib/tema'
import { TautkanWa } from '#/components/TautkanWa'
import { jenisPerangkat, pasangAplikasi, useStatusPasang } from '#/lib/pwa'
import type { JenisPerangkat } from '#/lib/pwa'
import { seo } from '#/lib/seo'
import { tampilNomorWa } from '#/lib/auth-client'
import { tampilIdAnggota } from '#/lib/id-anggota'

export const Route = createFileRoute('/_app/pengaturan')({
  loader: () => loadPengaturan(),
  head: () => ({ meta: seo({ judul: 'Pengaturan' }) }),
  pendingComponent: () => <KerangkaHalaman judul="Pengaturan" varian="pengaturan" />,
  component: PengaturanPage,
})

type Pesan = { tone: 'success' | 'error'; text: string } | null

const pesanGagal = (err: unknown, umum: string) =>
  err instanceof PengaturanApiError ? err.message : `${umum} Periksa koneksi internet lalu coba lagi.`

/** Tanggal WIB, mis. "12 Mei 2025"; null bila kosong/tidak valid (ditampilkan "Belum pernah mencadangkan"). */
function formatTanggalCadangan(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
}

function PengaturanPage() {
  const data = Route.useLoaderData()
  const { teacher } = Route.useRouteContext()
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Pengaturan" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:py-6">
        <ProfilGuru
          displayName={data.displayName}
          username={data.username}
          memberId={data.memberId}
          theme={data.theme}
          phoneNumber={data.phoneNumber}
        />
        <KelolaData lastBackupAt={data.lastBackupAt} />
        <PasangAplikasi />
        {teacher.isAdmin && (
          <Bagian id="admin-title" judul="Admin" keterangan="Lihat jumlah pengguna dan buka kunci akun guru.">
            <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/pengguna"
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-tautan ring-1 ring-garis hover:bg-permukaan"
            >
              <Ikon nama="murid" className="h-4 w-4" />
              Pengguna aplikasi
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-tautan ring-1 ring-garis hover:bg-permukaan"
            >
              <Ikon nama="kunci" className="h-4 w-4" />
              Kelola akun terkunci
            </Link>
            </div>
          </Bagian>
        )}
      </main>
    </div>
  )
}

function Bagian({ id, judul, keterangan, children }: { id: string; judul: string; keterangan?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-lg border border-garis bg-kartu p-4 md:px-5">
      <h2 id={id} className="font-serif text-lg font-semibold text-judul">
        {judul}
      </h2>
      {keterangan && <p className="text-sm text-redup">{keterangan}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Pasang aplikasi (PWA) — lihat #/lib/pwa
// ---------------------------------------------------------------------------
function PasangAplikasi() {
  const status = useStatusPasang()
  const [busy, setBusy] = useState(false)
  const [panduan, setPanduan] = useState(false)
  const [pesan, setPesan] = useState<Pesan>(null)
  // Jenis perangkat baru dibaca di browser (saat tombol ditekan), bukan saat render di server.
  const [perangkat, setPerangkat] = useState<JenisPerangkat>('komputer')

  async function pasang() {
    setPesan(null)
    // Browser sudah menyiapkan dialog pasang (Chrome/Edge): tampilkan langsung.
    if (status === 'bisa') {
      setBusy(true)
      try {
        const setuju = await pasangAplikasi()
        if (setuju) setPesan({ tone: 'success', text: 'Aplikasi sedang dipasang. Cari ikon Belajar Yuk!! di layar utama.' })
      } finally {
        setBusy(false)
      }
      return
    }
    // Dialog tidak tersedia (Safari iPhone, Firefox, atau browser belum siap): tampilkan langkahnya.
    setPerangkat(jenisPerangkat())
    setPanduan(true)
  }

  return (
    <Bagian
      id="pasang-title"
      judul="Instal Aplikasi"
      keterangan="Pasang Belajar Yuk!! di HP atau komputer supaya bisa dibuka langsung dari layar utama, seperti aplikasi biasa."
    >
      {status === 'terpasang' ? (
        <p className="inline-flex items-center gap-2 text-sm font-semibold">
          <Ikon nama="centang" className="h-4 w-4 text-tautan" />
          Aplikasi sudah terpasang di perangkat ini.
        </p>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={pasang}
            disabled={busy}
            aria-busy={busy}
            aria-expanded={status === 'bisa' ? undefined : panduan}
            aria-controls={status === 'bisa' ? undefined : 'panduan-instal'}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover disabled:cursor-wait sm:w-auto sm:py-2"
          >
            <Ikon nama="unduh" className="h-4 w-4" />
            Instal di perangkat ini
          </button>
          {pesan && <Notice tone={pesan.tone}>{pesan.text}</Notice>}
          {panduan && status !== 'bisa' && (
            <div id="panduan-instal" className="rounded-lg bg-permukaan p-3 text-sm">
              <p className="font-semibold">Cara memasang:</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                {perangkat === 'ios' && (
                  <>
                    <li>Buka halaman ini di <span className="font-semibold">Safari</span>.</li>
                    <li>
                      Ketuk tombol <span className="font-semibold">Bagikan</span> (kotak dengan panah ke atas) di
                      bawah layar.
                    </li>
                    <li>
                      Pilih <span className="font-semibold">Tambahkan ke Layar Utama</span>, lalu ketuk{' '}
                      <span className="font-semibold">Tambah</span>.
                    </li>
                  </>
                )}
                {perangkat === 'android' && (
                  <>
                    <li>Buka halaman ini di <span className="font-semibold">Chrome</span>.</li>
                    <li>
                      Ketuk menu <span className="font-semibold">⋮</span> di pojok kanan atas.
                    </li>
                    <li>
                      Pilih <span className="font-semibold">Instal aplikasi</span> atau{' '}
                      <span className="font-semibold">Tambahkan ke layar utama</span>, lalu ketuk{' '}
                      <span className="font-semibold">Instal</span>.
                    </li>
                  </>
                )}
                {perangkat === 'komputer' && (
                  <>
                    <li>Buka halaman ini di <span className="font-semibold">Chrome</span> atau <span className="font-semibold">Edge</span>.</li>
                    <li>
                      Klik ikon <span className="font-semibold">Instal</span> (layar dengan panah ke bawah) di ujung
                      kanan kolom alamat, atau buka menu <span className="font-semibold">⋮</span> →{' '}
                      <span className="font-semibold">Transmisikan, simpan, dan bagikan</span> →{' '}
                      <span className="font-semibold">Instal halaman sebagai aplikasi</span>.
                    </li>
                    <li>Klik <span className="font-semibold">Instal</span>.</li>
                  </>
                )}
              </ol>
            </div>
          )}
        </div>
      )}
    </Bagian>
  )
}

// ---------------------------------------------------------------------------
// 1. Profil Guru
// ---------------------------------------------------------------------------
function ProfilGuru({
  displayName,
  username,
  memberId,
  theme,
  phoneNumber,
}: {
  displayName: string | null
  username: string | null
  memberId: string | null
  theme: Theme
  phoneNumber: string | null
}) {
  const router = useRouter()
  const [nama, setNama] = useState(displayName ?? '')
  const [error, setError] = useState<string | null>(null)
  const [pesan, setPesan] = useState<Pesan>(null)
  const [busy, setBusy] = useState(false)

  async function simpan(e: FormEvent) {
    e.preventDefault()
    setPesan(null)
    const err = validateDisplayName(nama)
    setError(err)
    if (err) return
    setBusy(true)
    try {
      const s = await simpanNamaTampilan(normalizeDisplayName(nama))
      setNama(s.displayName ?? '')
      setPesan({ tone: 'success', text: `Disimpan. Laporan kini memakai nama “${s.displayName}”.` })
      void router.invalidate() // nama di bilah atas & laporan langsung ikut berubah
    } catch (err) {
      if (err instanceof PengaturanApiError && err.fields.displayName) setError(err.fields.displayName)
      setPesan({ tone: 'error', text: `Nama tampilan belum tersimpan. ${pesanGagal(err, '')}`.trim() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Bagian id="profil-title" judul="Profil">
      <form onSubmit={simpan} noValidate>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Field
              id="displayName"
              label="Nama tampilan"
              autoComplete="name"
              maxLength={DISPLAY_NAME_MAX + 20}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              error={error}
              hint={`Tampil di laporan & bilah atas, mis. Ustadzah Aisyah.${
                displayName ? '' : username ? ` Kosong = memakai @${username}.` : ''
              }`}
            />
          </div>
          <SubmitButton busy={busy} busyText="Menyimpan…" className="w-full shrink-0 sm:mt-6 sm:w-auto sm:py-2">
            Simpan
          </SubmitButton>
        </div>
        {pesan && (
          <div className="mt-3">
            <Notice tone={pesan.tone}>{pesan.text}</Notice>
          </div>
        )}
      </form>

      <NomorWa phoneNumber={phoneNumber} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-garis pt-3">
        <p className="text-sm text-redup">
          Akun <span className="font-medium text-teks">{username ? `@${username}` : '–'}</span>
          {memberId && (
            <span className="block">
              ID anggota <span className="font-medium text-teks tabular-nums select-all">{tampilIdAnggota(memberId)}</span>
            </span>
          )}
        </p>
        <PilihTema theme={theme} />
      </div>
    </Bagian>

  )
}

// ---------------------------------------------------------------------------
// Nomor WhatsApp (pemulihan kata sandi lewat kode WA)
// ---------------------------------------------------------------------------
function NomorWa({ phoneNumber }: { phoneNumber: string | null }) {
  const router = useRouter()
  const [buka, setBuka] = useState(false)
  const [pesan, setPesan] = useState<Pesan>(null)

  return (
    <div className="mt-4 border-t border-garis pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm">
          <span className="text-redup">WhatsApp </span>
          {phoneNumber ? (
            <span className="font-medium text-teks">{tampilNomorWa(phoneNumber)}</span>
          ) : (
            <span className="font-medium text-teks">belum ditautkan</span>
          )}
          <span className="block text-xs text-redup">Dipakai untuk menerima kode bila lupa kata sandi.</span>
        </p>
        {!buka && (
          <button
            type="button"
            onClick={() => {
              setBuka(true)
              setPesan(null)
            }}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-tautan ring-1 ring-garis-kuat hover:bg-permukaan"
          >
            {phoneNumber ? 'Ganti nomor' : 'Tautkan nomor'}
          </button>
        )}
      </div>
      {buka && (
        <div className="mt-3 max-w-sm">
          <TautkanWa
            onSelesai={(nomor) => {
              setBuka(false)
              setPesan({ tone: 'success', text: `Nomor WhatsApp ${tampilNomorWa(nomor)} sudah tertaut.` })
              void router.invalidate()
            }}
            aksiLain={{ label: 'Batal', onClick: () => setBuka(false) }}
          />
        </div>
      )}
      {pesan && (
        <div className="mt-3">
          <Notice tone={pesan.tone}>{pesan.text}</Notice>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. Preferensi Tampilan
// ---------------------------------------------------------------------------
const IKON_TEMA: Record<Theme, NamaIkon> = { light: 'matahari', dark: 'bulan', system: 'perangkat' }

function PilihTema({ theme }: { theme: Theme }) {
  const router = useRouter()
  const { teacher } = Route.useRouteContext()
  const [pilihan, setPilihan] = useState<Theme>(theme)
  const [pesan, setPesan] = useState<Pesan>(null)
  const [busy, setBusy] = useState(false)

  async function pilih(t: Theme) {
    if (t === pilihan || busy) return
    const sebelumnya = pilihan
    setPilihan(t)
    setPesan(null)
    setBusy(true)
    setTemaLokal(teacher.id, t) // langsung terlihat di seluruh aplikasi
    let tersimpan = false
    try {
      await simpanTema(t)
      tersimpan = true
      setPesan({ tone: 'success', text: `Tema disimpan: ${THEME_LABEL[t]}.` })
    } catch (err) {
      setPilihan(sebelumnya)
      setTemaLokal(teacher.id, sebelumnya)
      setPesan({ tone: 'error', text: `Tema belum tersimpan. ${pesanGagal(err, '')}`.trim() })
    } finally {
      setBusy(false) // pilihan bisa langsung diganti lagi
    }
    // Segarkan konteks guru (tema di <html>) di latar belakang, tanpa mengunci pilihan.
    if (tersimpan) void router.invalidate()
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <span id="tema-label" className="text-sm text-redup">
        Tema
      </span>
      <div
        role="radiogroup"
        aria-labelledby="tema-label"
        aria-busy={busy}
        className="inline-flex gap-0.5 rounded-lg bg-permukaan p-0.5 ring-1 ring-garis"
      >
        {THEMES.map((t) => (
          <label
            key={t}
            title={THEME_LABEL[t]}
            className={`flex h-11 w-11 items-center justify-center rounded-md transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-teks ${
              pilihan === t ? 'bg-kartu text-teks ring-1 ring-garis-kuat' : 'text-redup hover:text-teks'
            }`}
          >
            <input
              type="radio"
              name="tema"
              value={t}
              checked={pilihan === t}
              onChange={() => pilih(t)}
              disabled={busy}
              className="sr-only"
            />
            <Ikon nama={IKON_TEMA[t]} className={`h-5 w-5 ${pilihan === t ? 'text-emas' : ''}`} />
            <span className="sr-only">{THEME_LABEL[t]}</span>
          </label>
        ))}
      </div>
      {pesan && (
        <p
          role={pesan.tone === 'error' ? 'alert' : 'status'}
          className={pesan.tone === 'error' ? 'w-full text-right text-xs font-medium text-teks' : 'sr-only'}
        >
          {pesan.text}
        </p>
      )}
    </div>
  )

}

// ---------------------------------------------------------------------------
// 3. Kelola Data & Cadangan
// ---------------------------------------------------------------------------
function KelolaData({ lastBackupAt }: { lastBackupAt: string | null }) {
  const router = useRouter()
  const [terakhir, setTerakhir] = useState(lastBackupAt)
  const [pesan, setPesan] = useState<Pesan>(null)
  const [busy, setBusy] = useState(false)
  // Kunci sinkron: dua ketukan cepat sebelum React sempat menonaktifkan tombol tetap satu unduhan.
  const sedangJalan = useRef(false)
  const tanggal = formatTanggalCadangan(terakhir)

  async function unduh() {
    if (sedangJalan.current) return
    sedangJalan.current = true
    setPesan(null)
    setBusy(true)
    try {
      const { filename, backupAt } = await unduhCadangan()
      if (backupAt) {
        setTerakhir(backupAt)
        setPesan({ tone: 'success', text: `Cadangan berhasil diunduh sebagai ${filename}. Simpan berkas itu di tempat yang aman.` })
      } else {
        setPesan({
          tone: 'error',
          text: `Berkas ${filename} sudah terunduh, tetapi waktu cadangannya belum tercatat. Muat ulang halaman, lalu unduh sekali lagi bila perlu.`,
        })
      }
      void router.invalidate()
    } catch (err) {
      setPesan({ tone: 'error', text: `Cadangan belum terunduh. ${pesanGagal(err, '')}`.trim() })
    } finally {
      sedangJalan.current = false
      setBusy(false)
    }
  }

  return (
    <Bagian
      id="data-title"
      judul="Kelola Data & Cadangan"
      keterangan="Unduh semua data murid, setoran, dan nilainya untuk disimpan sendiri."
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          {tanggal ? (
            <>
              <span className="text-redup">Cadangan terakhir:</span> <span className="font-semibold">{tanggal}</span>
            </>
          ) : (
            <span className="font-semibold">Belum pernah mencadangkan</span>
          )}
        </p>
        <button
          type="button"
          onClick={unduh}
          disabled={busy}
          aria-busy={busy}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover disabled:cursor-wait sm:w-auto sm:py-2"
        >
          <MemuatTertunda aktif={busy} />
          {busy ? 'Menyiapkan berkas…' : 'Unduh Cadangan'}
        </button>
      </div>
      {pesan && (
        <div className="mt-3">
          <Notice tone={pesan.tone}>{pesan.text}</Notice>
        </div>
      )}
    </Bagian>
  )
}
