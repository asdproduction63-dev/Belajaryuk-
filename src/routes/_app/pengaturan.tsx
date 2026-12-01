// /pengaturan — Profil Guru (nama tampilan), Preferensi Tampilan (tema), Kelola Data & Cadangan.
// Data dari loadPengaturan (tabel settings, baris dibuat otomatis bila belum ada). Simpan lewat
// PUT /api/settings/profile & /api/settings/theme; unduh salinan lewat GET /api/export.
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { MemuatTertunda } from '#/components/TandaMemuat'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Field, SubmitButton } from '#/components/FormField'
import { Notice, PageHeader } from '#/components/PageHeader'
import { PengaturanApiError, loadPengaturan, simpanNamaTampilan, simpanTema, unduhSalinanData } from '#/lib/pengaturan'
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

/** Tanggal & jam WIB, mis. "Selasa, 1 Desember 2026 pukul 14.05 WIB". */
function formatWaktuCadangan(iso: string): string {
  const d = new Date(iso)
  const tgl = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
  return `${tgl} pukul ${jam} WIB`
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
      <h2 id={id} className="text-xl font-bold text-judul">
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
          <dd className="font-medium">{username ? `@${username}` : '—'}</dd>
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

  async function unduh() {
    setPesan(null)
    setBusy(true)
    try {
      const { backupAt, filename } = await unduhSalinanData()
      setTerakhir(backupAt)
      setPesan({ tone: 'success', text: `Salinan data berhasil dibuat dan diunduh sebagai ${filename}.` })
      void router.invalidate()
    } catch (err) {
      setPesan({ tone: 'error', text: `Salinan data gagal diunduh. ${pesanGagal(err, '')}`.trim() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Bagian
      id="data-title"
      judul="Kelola Data & Cadangan"
      keterangan="Unduh seluruh data Anda — murid aktif dan terarsip, semua setoran beserta nilainya, dan pengaturan — dalam satu berkas JSON."
    >
      <dl className="grid gap-1 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-redup">Cadangan terakhir</dt>
        <dd className="font-semibold">{terakhir ? formatWaktuCadangan(terakhir) : 'Belum pernah'}</dd>
      </dl>
      <p className="mt-3 rounded-lg bg-sorot px-3 py-2 text-sm text-teks">
        Berkas ini adalah salinan untuk Anda simpan sendiri — aplikasi tidak menyimpannya di tempat lain, jadi simpan di
        tempat yang aman.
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
        {busy ? 'Menyiapkan berkas…' : 'Unduh salinan data'}
      </button>
    </Bagian>
  )
}
