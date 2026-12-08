// /lupa-kata-sandi — pemulihan kata sandi lewat email ATAU WhatsApp, dari satu kolom isian.
// - Ada "@" → email: tautan pemulihan (Better Auth requestPasswordReset) → /atur-ulang-kata-sandi.
// - Selain itu → nomor WA: kode 6 angka (phoneNumber.requestPasswordReset), lalu di halaman ini
//   juga guru mengetik kode + kata sandi baru (phoneNumber.resetPassword).
// Pesan setelah kirim SELALU sama, terdaftar atau tidak, supaya tidak bisa dipakai menebak akun.
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AuthCard } from '#/components/AuthCard'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import { seo } from '#/lib/seo'
import {
  PASSWORD_MIN,
  authClient,
  authErrorMessage,
  normalisasiNomorWa,
  tampilNomorWa,
  validateEmail,
  validateKodeOtp,
  validateNewPassword,
  validateNomorWa,
} from '#/lib/auth-client'

export const Route = createFileRoute('/lupa-kata-sandi')({
  head: () => ({ meta: seo({
      judul: 'Lupa Kata Sandi',
      deskripsi: 'Minta tautan untuk mengatur ulang kata sandi akun Belajar Yuk!! Anda.',
    }) }),
  component: LupaSandiPage,
})

/** Jeda sebelum kode WA boleh diminta ulang (detik). */
const JEDA_KIRIM_ULANG = 60

function KembaliMasuk() {
  return (
    <p className="mt-4 text-center text-sm">
      <Link to="/masuk" className="font-semibold text-tautan hover:underline">
        <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke halaman masuk
      </Link>
    </p>
  )
}

type Terkirim = { lewat: 'email'; ke: string } | { lewat: 'wa'; ke: string }

function LupaSandiPage() {
  const [akun, setAkun] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [terkirim, setTerkirim] = useState<Terkirim | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = akun.trim()
    const lewatEmail = v.includes('@')
    const err = v === '' ? 'Isi email atau nomor WhatsApp akun Anda.' : lewatEmail ? validateEmail(v) : validateNomorWa(v)
    setError(err)
    setFormError(null)
    if (err) return

    setBusy(true)
    try {
      const nomor = lewatEmail ? '' : normalisasiNomorWa(v)
      const { error: apiError } = lewatEmail
        ? await authClient.requestPasswordReset({ email: v, redirectTo: '/atur-ulang-kata-sandi' })
        : await authClient.phoneNumber.requestPasswordReset({ phoneNumber: nomor })
      // Batas percobaan berlaku sama untuk semua akun, jadi aman diberitahukan.
      if (apiError?.status === 429) {
        setFormError(authErrorMessage(apiError)) // kuota WA: pesan server menyebut lama menunggu
        return
      }
      // Selain itu (terdaftar atau tidak) jawabannya selalu sama.
      setTerkirim(lewatEmail ? { lewat: 'email', ke: v } : { lewat: 'wa', ke: nomor })
    } catch {
      setFormError('Permintaan tidak terkirim. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  if (terkirim?.lewat === 'email') {
    return (
      <AuthCard title="Periksa email Anda" subtitle="Permintaan pemulihan kata sandi sudah kami terima.">
        <div role="status" className="pesan block bg-info">
          Bila <span className="break-all font-semibold">{terkirim.ke}</span> terdaftar, petunjuk untuk mengatur ulang kata
          sandi sudah dikirim ke email tersebut. Tautannya berlaku 60 menit.
        </div>
        <p className="mt-3 text-sm text-redup">
          Tidak menemukan emailnya? Periksa folder spam, atau{' '}
          <button type="button" onClick={() => setTerkirim(null)} className="font-semibold text-tautan hover:underline">
            kirim ulang
          </button>
          .
        </p>
        <KembaliMasuk />
      </AuthCard>
    )
  }

  if (terkirim?.lewat === 'wa') {
    return <IsiKodeWa nomor={terkirim.ke} onGantiAkun={() => setTerkirim(null)} />
  }

  return (
    <AuthCard
      title="Lupa kata sandi"
      subtitle="Masukkan email atau nomor WhatsApp akun Anda. Kami kirim tautan ke email, atau kode ke WhatsApp."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field
          id="akun"
          label="Email atau nomor WhatsApp"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={akun}
          onChange={(e) => setAkun(e.target.value)}
          error={error}
          hint="Nomor WhatsApp hanya bisa dipakai bila sudah ditautkan di Pengaturan."
        />
        <SubmitButton busy={busy} busyText="Mengirim…">
          Kirim
        </SubmitButton>
      </form>
      <KembaliMasuk />
    </AuthCard>
  )
}

/** Langkah 2 jalur WhatsApp: kode dari WA + kata sandi baru. */
function IsiKodeWa({ nomor, onGantiAkun }: { nomor: string; onGantiAkun: () => void }) {
  const router = useRouter()
  const [kode, setKode] = useState('')
  const [password, setPassword] = useState('')
  const [ulang, setUlang] = useState('')
  const [errors, setErrors] = useState<{ kode?: string; password?: string; ulang?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sisaJeda, setSisaJeda] = useState(JEDA_KIRIM_ULANG)

  useEffect(() => {
    if (sisaJeda <= 0) return
    const t = setTimeout(() => setSisaJeda((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [sisaJeda])

  async function kirimUlang() {
    setFormError(null)
    setInfo(null)
    setBusy(true)
    try {
      const { error } = await authClient.phoneNumber.requestPasswordReset({ phoneNumber: nomor })
      if (error?.status === 429) {
        setFormError(authErrorMessage(error))
        return
      }
      setKode('')
      setInfo('Kode baru sudah diminta. Kode sebelumnya tidak berlaku lagi.')
      setSisaJeda(JEDA_KIRIM_ULANG)
    } catch {
      setFormError('Permintaan tidak terkirim. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    const kErr = validateKodeOtp(kode)
    if (kErr) next.kode = kErr
    const pErr = validateNewPassword(password)
    if (pErr) next.password = pErr
    if (ulang === '') next.ulang = 'Ulangi kata sandi baru.'
    else if (ulang !== password) next.ulang = 'Kedua kata sandi tidak sama. Ketik ulang dengan teliti.'
    setErrors(next)
    setFormError(null)
    setInfo(null)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    try {
      const { error } = await authClient.phoneNumber.resetPassword({
        phoneNumber: nomor,
        otp: kode.trim(),
        newPassword: password,
      })
      if (error) {
        if (error.code === 'INVALID_OTP') setErrors({ kode: authErrorMessage(error) })
        else if (error.code?.startsWith('PASSWORD_')) setErrors({ password: authErrorMessage(error) })
        else if (error.code === 'OTP_EXPIRED' || error.code === 'OTP_NOT_FOUND' || error.code === 'TOO_MANY_ATTEMPTS')
          setFormError(authErrorMessage(error))
        // Nomor tidak tertaut ke akun mana pun: jawab sama seperti kode salah/kedaluwarsa.
        else if (error.status === 400) setFormError('Kode tidak berlaku. Minta kode baru.')
        else setFormError(authErrorMessage(error))
        return
      }
      // Sesi lama sudah dihapus server; segarkan status login lalu ke halaman masuk.
      await router.invalidate()
      await router.navigate({ to: '/masuk', search: { sandi: 'diperbarui' }, replace: true })
    } catch {
      setFormError('Kata sandi belum tersimpan. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title="Masukkan kode dari WhatsApp" subtitle="Lalu buat kata sandi baru untuk akun Anda.">
      <div role="status" className="pesan block bg-info">
        Bila <span className="font-semibold">{tampilNomorWa(nomor)}</span> tertaut ke akun, kode 6 angka sudah dikirim
        lewat WhatsApp. Kode berlaku 5 menit.
      </div>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
        <FormError message={formError} />
        {info && (
          <p role="status" className="text-sm text-redup">
            {info}
          </p>
        )}
        <Field
          id="kode"
          label="Kode dari WhatsApp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={kode}
          onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))}
          error={errors.kode}
        />
        <Field
          id="password"
          label="Kata sandi baru"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint={`Minimal ${PASSWORD_MIN} karakter. Setelah disimpan, semua perangkat yang masih masuk akan dikeluarkan.`}
        />
        <Field
          id="ulang"
          label="Ulangi kata sandi baru"
          type="password"
          autoComplete="new-password"
          value={ulang}
          onChange={(e) => setUlang(e.target.value)}
          error={errors.ulang}
        />
        <SubmitButton busy={busy} busyText="Menyimpan…">
          Simpan kata sandi baru
        </SubmitButton>
      </form>
      <p className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        <button
          type="button"
          disabled={busy || sisaJeda > 0}
          onClick={() => void kirimUlang()}
          className="font-semibold text-tautan hover:underline disabled:cursor-default disabled:font-medium disabled:text-redup disabled:no-underline"
        >
          {sisaJeda > 0 ? `Kirim ulang kode dalam ${sisaJeda} dtk` : 'Kirim ulang kode'}
        </button>
        <button type="button" onClick={onGantiAkun} className="font-semibold text-tautan hover:underline">
          Pakai email / nomor lain
        </button>
      </p>
      <KembaliMasuk />
    </AuthCard>
  )
}
