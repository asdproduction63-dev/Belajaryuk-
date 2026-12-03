// Menautkan nomor WhatsApp ke akun guru yang sedang masuk, dalam dua langkah:
// 1) ketik nomor → kode 6 angka dikirim lewat WA, 2) ketik kode → nomor tersimpan & terverifikasi.
// Nomor baru tersimpan setelah kode benar, jadi nomor yang salah ketik tidak pernah tertaut.
// Dipakai di /daftar (setelah akun dibuat) dan /pengaturan.
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import {
  authClient,
  authErrorMessage,
  normalisasiNomorWa,
  tampilNomorWa,
  validateKodeOtp,
  validateNomorWa,
} from '#/lib/auth-client'

/** Jeda sebelum kode boleh dikirim ulang (detik). */
const JEDA_KIRIM_ULANG = 60

export function TautkanWa({
  nomorAwal = '',
  kirimOtomatis = false,
  onSelesai,
  aksiLain,
}: {
  /** Isi awal kolom nomor (boleh format bebas, mis. 0812…). */
  nomorAwal?: string
  /** Langsung kirim kode ke nomorAwal saat muncul (dipakai setelah mendaftar). */
  kirimOtomatis?: boolean
  onSelesai: (nomor: string) => void
  /** Tombol sekunder di bawah form, mis. "Lewati" atau "Batal". */
  aksiLain?: { label: string; onClick: () => void }
}) {
  const [nomor, setNomor] = useState(nomorAwal)
  const [terkirimKe, setTerkirimKe] = useState<string | null>(null)
  const [kode, setKode] = useState('')
  const [errNomor, setErrNomor] = useState<string | null>(null)
  const [errKode, setErrKode] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sisaJeda, setSisaJeda] = useState(0)

  useEffect(() => {
    if (sisaJeda <= 0) return
    const t = setTimeout(() => setSisaJeda((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [sisaJeda])

  async function kirimKode(nilai: string) {
    const err = validateNomorWa(nilai)
    setErrNomor(err)
    setFormError(null)
    if (err) return
    const n = normalisasiNomorWa(nilai)
    setBusy(true)
    try {
      const { error } = await authClient.phoneNumber.sendOtp({ phoneNumber: n })
      if (error) {
        if (error.code === 'INVALID_PHONE_NUMBER') setErrNomor(authErrorMessage(error))
        else setFormError(authErrorMessage(error))
        return
      }
      setTerkirimKe(n)
      setKode('')
      setErrKode(null)
      setSisaJeda(JEDA_KIRIM_ULANG)
    } catch {
      setFormError('Kode belum terkirim. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  // Kirim otomatis sekali saja (ref mencegah kiriman ganda saat React StrictMode).
  const sudahOtomatis = useRef(false)
  useEffect(() => {
    if (!kirimOtomatis || sudahOtomatis.current || !nomorAwal) return
    sudahOtomatis.current = true
    void kirimKode(nomorAwal)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function verifikasi(e: FormEvent) {
    e.preventDefault()
    if (!terkirimKe) return
    const err = validateKodeOtp(kode)
    setErrKode(err)
    setFormError(null)
    if (err) return
    setBusy(true)
    try {
      const { error } = await authClient.phoneNumber.verify({
        phoneNumber: terkirimKe,
        code: kode.trim(),
        updatePhoneNumber: true,
      })
      if (error) {
        if (error.code === 'INVALID_OTP') setErrKode(authErrorMessage(error))
        else setFormError(authErrorMessage(error))
        return
      }
      onSelesai(terkirimKe)
    } catch {
      setFormError('Nomor belum tersimpan. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const tombolLain = aksiLain && (
    <button
      type="button"
      onClick={aksiLain.onClick}
      className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-redup hover:bg-permukaan hover:text-teks"
    >
      {aksiLain.label}
    </button>
  )

  if (!terkirimKe) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void kirimKode(nomor)
        }}
        noValidate
        className="space-y-3"
      >
        <FormError message={formError} />
        <Field
          id="nomor-wa"
          label="Nomor WhatsApp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          value={nomor}
          onChange={(e) => setNomor(e.target.value)}
          error={errNomor}
          hint="Kami kirim kode 6 angka ke nomor ini lewat WhatsApp."
        />
        <SubmitButton busy={busy} busyText="Mengirim kode…">
          Kirim kode
        </SubmitButton>
        {tombolLain}
      </form>
    )
  }

  return (
    <form onSubmit={verifikasi} noValidate className="space-y-3">
      <p role="status" className="text-sm text-redup">
        Kode dikirim lewat WhatsApp ke <span className="font-semibold text-teks">{tampilNomorWa(terkirimKe)}</span>.
        Berlaku 5 menit.
      </p>
      <FormError message={formError} />
      <Field
        id="kode-wa"
        label="Kode dari WhatsApp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={kode}
        onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))}
        error={errKode}
      />
      <SubmitButton busy={busy} busyText="Memeriksa…">
        Simpan nomor
      </SubmitButton>
      <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        <button
          type="button"
          disabled={busy || sisaJeda > 0}
          onClick={() => void kirimKode(terkirimKe)}
          className="font-semibold text-tautan hover:underline disabled:cursor-default disabled:font-medium disabled:text-redup disabled:no-underline"
        >
          {sisaJeda > 0 ? `Kirim ulang dalam ${sisaJeda} dtk` : 'Kirim ulang kode'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setTerkirimKe(null)
            setFormError(null)
          }}
          className="font-semibold text-tautan hover:underline"
        >
          Ganti nomor
        </button>
      </p>
      {tombolLain}
    </form>
  )
}
