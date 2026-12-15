// /daftar — pendaftaran akun guru: username, email, nama lengkap, kata sandi.
// Setelah berhasil, Better Auth langsung membuat sesi (guru otomatis masuk).
// Nomor WhatsApp opsional: bila diisi, setelah akun dibuat guru diminta memasukkan kode yang dikirim
// ke WA itu (nomor baru tersimpan bila kodenya benar). Langkah ini boleh dilewati.
import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { AuthCard } from '#/components/AuthCard'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import {
  authClient,
  authErrorMessage,
  safeRedirect,
  validateNomorWa,
  validateUsername,
} from '#/lib/auth-client'
import { validateSandiBaru, validateUlangSandi } from '#/lib/aturan-sandi'
import { getCurrentTeacher } from '#/lib/session'
import { seo } from '#/lib/seo'
import { KolomSandiBaru } from '#/components/ProgresSandi'
import { TautkanWa } from '#/components/TautkanWa'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Fields = 'username' | 'email' | 'name' | 'password' | 'ulang' | 'wa'

export const Route = createFileRoute('/daftar')({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } =>
    typeof s.redirect === 'string' ? { redirect: s.redirect } : {},
  beforeLoad: async ({ search }) => {
    if (await getCurrentTeacher()) throw redirect({ href: safeRedirect(search.redirect) })
  },
  head: () => ({ meta: seo({
      judul: 'Daftar Akun',
      deskripsi: 'Buat akun guru di Belajar Yuk!! dan mulai mencatat setoran bacaan, hafalan, dan tajwid murid.',
    }) }),
  component: DaftarPage,
})

function DaftarPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const [values, setValues] = useState<Record<Fields, string>>({ username: '', email: '', name: '', password: '', ulang: '', wa: '' })
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Akun sudah dibuat; tinggal verifikasi nomor WhatsApp.
  const [verifikasiWa, setVerifikasiWa] = useState(false)

  const set = (k: Fields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [k]: k === 'username' ? e.target.value.toLowerCase() : e.target.value }))

  function validate(): Partial<Record<Fields, string>> {
    const errs: Partial<Record<Fields, string>> = {}
    const u = validateUsername(values.username.trim())
    if (u) errs.username = u
    const email = values.email.trim()
    if (email === '') errs.email = 'Email wajib diisi.'
    else if (!EMAIL_RE.test(email)) errs.email = 'Format email tidak valid.'
    if (values.name.trim() === '') errs.name = 'Nama lengkap wajib diisi.'
    const p = validateSandiBaru(values.password)
    if (p) errs.password = p
    const ul = validateUlangSandi(values.password, values.ulang)
    if (ul) errs.ulang = ul
    if (values.wa.trim() !== '') {
      const w = validateNomorWa(values.wa)
      if (w) errs.wa = w
    }
    return errs
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    setFormError(null)
    if (Object.keys(errs).length > 0) return

    setBusy(true)
    const { error } = await authClient.signUp.email({
      username: values.username.trim(),
      email: values.email.trim(),
      name: values.name.trim(),
      password: values.password,
    })
    if (error) {
      const message = authErrorMessage(error)
      // Tampilkan di bawah kolom yang bersangkutan bila jelas kolomnya.
      if (error.code === 'USERNAME_IS_ALREADY_TAKEN' || error.code?.startsWith('USERNAME_') || error.code === 'INVALID_USERNAME')
        setErrors({ username: message })
      else if (error.code?.startsWith('USER_ALREADY_EXISTS') || error.code === 'INVALID_EMAIL') setErrors({ email: message })
      else if (error.code?.startsWith('PASSWORD_')) setErrors({ password: message })
      else setFormError(message)
      setBusy(false)
      return
    }
    if (values.wa.trim() !== '') {
      setVerifikasiWa(true)
      return
    }
    await masukAplikasi()
  }

  async function masukAplikasi() {
    await router.invalidate()
    await router.navigate({ href: safeRedirect(search.redirect), replace: true })
  }

  if (verifikasiWa) {
    return (
      <AuthCard title="Verifikasi nomor WhatsApp" subtitle="Akun sudah dibuat. Satu langkah lagi agar nomor ini bisa dipakai saat lupa kata sandi.">
        <TautkanWa
          nomorAwal={values.wa}
          kirimOtomatis
          onSelesai={() => void masukAplikasi()}
          aksiLain={{ label: 'Lewati, tautkan nanti di Pengaturan', onClick: () => void masukAplikasi() }}
        />
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Daftar Akun Guru" subtitle="Buat akun untuk mulai mencatat setoran.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field
          id="username"
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          value={values.username}
          onChange={set('username')}
          error={errors.username}
          hint="3–20 karakter: huruf kecil, angka, atau garis bawah (_)."
        />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={set('email')}
          error={errors.email}
        />
        <Field
          id="name"
          label="Nama lengkap"
          autoComplete="name"
          value={values.name}
          onChange={set('name')}
          error={errors.name}
        />
        <KolomSandiBaru
          label="Kata sandi"
          sandi={values.password}
          ulang={values.ulang}
          errors={errors}
          onSandi={(password) => setValues((v) => ({ ...v, password }))}
          onUlang={(ulang) => setValues((v) => ({ ...v, ulang }))}
          onErrors={(e) => setErrors((v) => ({ ...v, ...e }))}
        />
        <Field
          id="wa"
          label="Nomor WhatsApp"
          requiredMark={false}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          value={values.wa}
          onChange={set('wa')}
          error={errors.wa}
          hint="Untuk menerima kode bila lupa kata sandi. Contoh: 0812 3456 7890"
        />
        <SubmitButton busy={busy} busyText="Mendaftarkan…">
          Daftar
        </SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm text-redup">
        Sudah punya akun?{' '}
        <Link to="/masuk" search={search} className="font-semibold text-tautan hover:underline">
          Masuk
        </Link>
      </p>
    </AuthCard>
  )
}
