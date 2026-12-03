// /pengaturan — Profil Guru (nama tampilan), Preferensi Tampilan (tema), Kelola Data & Cadangan.
// Data dari loadPengaturan (tabel settings, baris dibuat otomatis bila belum ada). Simpan lewat
// PUT /api/settings/profile & /api/settings/theme; unduh cadangan lewat GET /api/export, lalu
// POST /api/settings/backup mencatat "Cadangan terakhir".
import { createFileRoute, useRouter } from '@tanstack/react-router'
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

export const Route = createFileRoute('/_app/pengaturan')({
  loader: () => loadPengaturan(),
  head: () => ({ meta: [{ title: 'Pengaturan' }] }),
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
  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader title="Pengaturan" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:py-6">
        <ProfilGuru displayName={data.displayName} username={data.username} />
        <PreferensiTampilan theme={data.theme} />
        <KelolaData lastBackupAt={data.lastBackupAt} />
      </main>
    </div>
  )
}

function Bagian({ id, judul, keterangan, children }: { id: string; judul: string; keterangan: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-lg border border-garis bg-kartu p-4 md:p-6">
      <h2 id={id} className="font-serif text-xl font-semibold text-judul">
        {judul}
      </h2>
      <p className="mt-0.5 text-sm text-redup">{keterangan}</p>
      <div className="mt-4">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// 1. Profil Guru
// ---------------------------------------------------------------------------
function ProfilGuru({ displayName, username }: { displayName: string | null; username: string | null }) {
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
      setPesan({ tone: 'success', text: `Nama tampilan disimpan. Laporan bulanan kini memakai nama “${s.displayName}”.` })
      void router.invalidate() // nama di bilah atas & laporan langsung ikut berubah
    } catch (err) {
      if (err instanceof PengaturanApiError && err.fields.displayName) setError(err.fields.displayName)
      setPesan({ tone: 'error', text: `Nama tampilan belum tersimpan. ${pesanGagal(err, '')}`.trim() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Bagian id="profil-title" judul="Profil Guru" keterangan="Nama yang tampil di laporan bulanan dan bilah atas aplikasi.">
      <form onSubmit={simpan} noValidate className="space-y-4">
        <Field
          id="displayName"
          label="Nama tampilan"
          requiredMark
          autoComplete="name"
          maxLength={DISPLAY_NAME_MAX + 20}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          error={error}
          hint={`Contoh: Ustadzah Aisyah. 2–${DISPLAY_NAME_MAX} karakter.${
            displayName ? '' : username ? ` Selama belum diisi, laporan memakai username @${username}.` : ''
          }`}
        />
        <dl className="grid gap-1 rounded-lg bg-permukaan px-3 py-2 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-redup">Username akun</dt>
          <dd className="font-medium">{username ? `@${username}` : '–'}</dd>
          <dt className="text-redup">Catatan</dt>
          <dd className="text-redup">Username dan email akun tidak berubah saat nama tampilan disimpan.</dd>
        </dl>
        {pesan && <Notice tone={pesan.tone}>{pesan.text}</Notice>}
        <SubmitButton busy={busy} busyText="Menyimpan…" className="w-full sm:w-auto">
          Simpan profil
        </SubmitButton>
      </form>
    </Bagian>
  )
}

// ---------------------------------------------------------------------------
// 2. Preferensi Tampilan
// ---------------------------------------------------------------------------
const KETERANGAN_TEMA: Record<Theme, string> = {
  light: 'Latar terang sepanjang waktu.',
  dark: 'Latar gelap, nyaman di malam hari.',
  system: 'Mengikuti pengaturan terang/gelap perangkat. Bawaan.',
}

function PreferensiTampilan({ theme }: { theme: Theme }) {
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
    <Bagian
      id="tampilan-title"
      judul="Preferensi Tampilan"
      keterangan="Pilih tema aplikasi. Laporan bulanan tetap tercetak hitam di atas putih apa pun temanya."
    >
      <fieldset aria-busy={busy}>
        <legend className="mb-2 text-sm font-medium">Tema</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {THEMES.map((t) => (
            <label
              key={t}
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                pilihan === t
                  ? 'border-aksen bg-permukaan ring-2 ring-emas-terang/60'
                  : 'border-garis hover:border-garis-kuat'
              }`}
            >
              <input
                type="radio"
                name="tema"
                value={t}
                checked={pilihan === t}
                onChange={() => pilih(t)}
                disabled={busy}
                className="mt-1 accent-aksen"
              />
              <span>
                <span className="block font-semibold">{THEME_LABEL[t]}</span>
                <span className="block text-xs text-redup">{KETERANGAN_TEMA[t]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {pesan && (
        <div className="mt-3">
          <Notice tone={pesan.tone}>{pesan.text}</Notice>
        </div>
      )}
    </Bagian>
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
      keterangan="Berkas cadangan berisi seluruh catatan murid Anda (data murid, semua setoran, dan nilainya) untuk Anda simpan sendiri."
    >
      <p className="rounded-lg bg-permukaan px-3 py-2 text-sm">
        {tanggal ? (
          <>
            <span className="text-redup">Cadangan terakhir:</span> <span className="font-semibold">{tanggal}</span>
          </>
        ) : (
          <span className="font-semibold">Belum pernah mencadangkan</span>
        )}
      </p>
      {pesan && (
        <div className="mt-3">
          <Notice tone={pesan.tone}>{pesan.text}</Notice>
        </div>
      )}
      <button
        type="button"
        onClick={unduh}
        disabled={busy}
        aria-busy={busy}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-aksen px-4 py-2.5 font-semibold text-aksen-teks hover:bg-aksen-hover disabled:cursor-wait sm:w-auto"
      >
        <MemuatTertunda aktif={busy} />
        {busy ? 'Menyiapkan berkas…' : 'Unduh Cadangan'}
      </button>
    </Bagian>
  )
}
