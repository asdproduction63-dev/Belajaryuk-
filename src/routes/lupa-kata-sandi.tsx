// /lupa-kata-sandi — minta tautan pemulihan kata sandi (Better Auth requestPasswordReset).
// Pesan setelah kirim SELALU sama, terdaftar atau tidak, supaya tidak bisa dipakai menebak akun.
import { Link, createFileRoute } from '@tanstack/react-router'
import { Ikon } from '#/components/Ikon'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { AuthCard } from '#/components/AuthCard'
import { Field, FormError, SubmitButton } from '#/components/FormField'
import { authClient, validateEmail } from '#/lib/auth-client'

export const Route = createFileRoute('/lupa-kata-sandi')({
  head: () => ({ meta: [{ title: 'Lupa Kata Sandi' }] }),
  component: LupaSandiPage,
})

function KembaliMasuk() {
  return (
    <p className="mt-4 text-center text-sm">
      <Link to="/masuk" className="font-semibold text-tautan hover:underline">
        <Ikon nama="panahKiri" className="mr-1 h-4 w-4 align-[-3px]" />Kembali ke halaman masuk
      </Link>
    </p>
  )
}

function LupaSandiPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [terkirim, setTerkirim] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = email.trim()
    const err = validateEmail(v)
    setError(err)
    setFormError(null)
    if (err) return

    setBusy(true)
    try {
      const { error: apiError } = await authClient.requestPasswordReset({ email: v, redirectTo: '/atur-ulang-kata-sandi' })
      // Batas percobaan berlaku sama untuk semua email, jadi aman diberitahukan.
      if (apiError?.status === 429) {
        setFormError('Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.')
        return
      }
      // Selain itu — terdaftar atau tidak — jawabannya selalu sama.
      setTerkirim(v)
    } catch {
      setFormError('Permintaan tidak terkirim. Periksa koneksi internet lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  if (terkirim) {
    return (
      <AuthCard title="Periksa email Anda" subtitle="Permintaan pemulihan kata sandi sudah kami terima.">
        <div role="status" className="rounded-lg border-l-4 border-biru bg-info px-4 py-3 text-sm text-teks">
          Bila <span className="break-all font-semibold">{terkirim}</span> terdaftar, petunjuk untuk mengatur ulang kata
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

  return (
    <AuthCard
      title="Lupa kata sandi"
      subtitle="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field
          id="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <SubmitButton busy={busy} busyText="Mengirim…">
          Kirim tautan pemulihan
        </SubmitButton>
      </form>
      <KembaliMasuk />
    </AuthCard>
  )
}
