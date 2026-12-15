// Konfigurasi Better Auth: akun guru memakai email + kata sandi dan username unik.
// Pemulihan kata sandi memakai fitur bawaan Better Auth (token di tabel `verification`):
// POST /api/auth/request-password-reset → hook sendResetPassword → email (Resend) / log server
// (lihat #/server/email), lalu GET /api/auth/reset-password/:token → /atur-ulang-kata-sandi,
// lalu POST /api/auth/reset-password. Kata sandi tetap di-hash bawaan Better Auth (tabel account).
//
// Pemulihan lewat WhatsApp (plugin phoneNumber + Fonnte, lihat #/server/whatsapp):
// POST /api/auth/phone-number/request-password-reset → kode 6 digit ke WA (hanya bila nomor itu
// sudah terverifikasi milik akun), lalu POST /api/auth/phone-number/reset-password { otp, … }.
// Nomor WA hanya bisa disimpan lewat send-otp + verify { updatePhoneNumber: true } oleh guru yang
// sedang masuk, jadi nomor yang salah ketik tidak pernah tersimpan dan tidak bisa dipakai orang lain.
import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { phoneNumber, username } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { validateSandiBaru } from '#/lib/aturan-sandi'
import { db } from '#/server/db'
import { sendPasswordResetEmail } from '#/server/email'
import { catatGagal, cekKunci, pesanKunci, resetHitungan } from '#/server/kunci-login'
import { ambilKuotaWa } from '#/server/kuota-wa'
import type { Identitas, StatusKunci } from '#/server/kunci-login'
import * as schema from '#/server/schema'
import { kirimKodePemulihanWa, kirimKodeVerifikasiWa } from '#/server/whatsapp'

/** Masa berlaku tautan pemulihan kata sandi. */
export const RESET_PASSWORD_EXPIRES_MINUTES = 60

/** Masa berlaku kode OTP WhatsApp (verifikasi nomor & pemulihan kata sandi). */
export const WA_OTP_EXPIRES_MINUTES = 5

/** Nomor WA tersimpan dalam format internasional tanpa +, mis. 6281234567890. */
const NOMOR_WA_RE = /^628\d{7,12}$/

// Kunci akun setelah salah kata sandi berulang (aturan lengkap di #/server/kunci-login).
function identitasMasuk(path: string, body: Record<string, unknown>): Identitas | null {
  if (path === '/sign-in/username' && typeof body.username === 'string' && body.username !== '')
    return { username: body.username }
  if (path === '/sign-in/email' && typeof body.email === 'string' && body.email !== '') return { email: body.email }
  return null
}

const errorKunci = (s: NonNullable<StatusKunci>) =>
  new APIError('FORBIDDEN', {
    message: pesanKunci(s),
    code: s.jenis === 'admin' ? 'ACCOUNT_LOCKED_ADMIN' : 'ACCOUNT_LOCKED_TEMPORARY',
  })

const KODE_SANDI_SALAH = new Set(['INVALID_USERNAME_OR_PASSWORD', 'INVALID_EMAIL_OR_PASSWORD'])

/** Sesudah masuk: hitung kata sandi salah, atau kosongkan hitungan bila berhasil. */
const hitungPercobaanMasuk = createAuthMiddleware(async (ctx) => {
  const id = identitasMasuk(ctx.path, (ctx.body ?? {}) as Record<string, unknown>)
  if (!id) return
  const hasil = ctx.context.returned
  if (isAPIError(hasil)) {
    const kode = (hasil.body as { code?: string } | undefined)?.code
    if (hasil.statusCode !== 401 || !kode || !KODE_SANDI_SALAH.has(kode)) return
    const kunci = await catatGagal(id)
    if (kunci) throw errorKunci(kunci)
    return
  }
  const userId = (hasil as { user?: { id?: string } } | undefined)?.user?.id
  if (userId) await resetHitungan(userId)
})

/** Tolak (429) bila kuota kode WA habis; nomor tidak sah dibiarkan, nanti ditolak validator plugin. */
async function cekKuotaWa(body: Record<string, unknown>, jenis: 'verifikasi' | 'pemulihan', userId: string | null) {
  const nomor = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : ''
  if (!NOMOR_WA_RE.test(nomor)) return
  const tolak = await ambilKuotaWa(nomor, jenis, userId)
  if (tolak) throw new APIError('TOO_MANY_REQUESTS', { message: tolak, code: 'WA_QUOTA_EXCEEDED' })
}

/** Diperiksa juga di server karena pemeriksaan di form bisa dilewati dengan memanggil API langsung. */
function tolakSandiLemah(sandi: unknown) {
  if (typeof sandi !== 'string') return
  const pesan = validateSandiBaru(sandi)
  if (pesan) throw new APIError('BAD_REQUEST', { message: pesan, code: 'PASSWORD_TOO_WEAK' })
}

// Endpoint plugin phoneNumber yang TIDAK dipakai aplikasi ini ditutup, dan kolom nomor tidak boleh
// diisi langsung lewat pendaftaran/ubah profil (harus lewat kode OTP).
const batasiNomorWa = createAuthMiddleware(async (ctx) => {
  const body = (ctx.body ?? {}) as Record<string, unknown>
  switch (ctx.path) {
    case '/sign-in/username':
    case '/sign-in/email': {
      // Akun terkunci ditolak SEBELUM kata sandi diperiksa (lihat #/server/kunci-login).
      const id = identitasMasuk(ctx.path, body)
      const kunci = id ? await cekKunci(id) : null
      if (kunci) throw errorKunci(kunci)
      break
    }
    case '/sign-in/phone-number':
      throw new APIError('NOT_FOUND')
    case '/phone-number/send-otp': {
      // Hanya guru yang sedang masuk (menautkan nomornya sendiri); cegah orang luar memakai
      // layanan ini untuk mengirim pesan ke nomor sembarang.
      const sesi = await getSessionFromCtx(ctx)
      if (!sesi) throw new APIError('UNAUTHORIZED')
      await cekKuotaWa(body, 'verifikasi', sesi.user.id)
      break
    }
    case '/phone-number/request-password-reset':
      await cekKuotaWa(body, 'pemulihan', null)
      break
    case '/phone-number/verify':
      // Hanya untuk menautkan nomor ke akun yang sedang masuk, bukan sebagai cara masuk.
      if (body.updatePhoneNumber !== true) throw new APIError('BAD_REQUEST')
      break
    case '/sign-up/email':
    case '/update-user':
      if ('phoneNumber' in body || 'phoneNumberVerified' in body) throw new APIError('BAD_REQUEST')
      if (ctx.path === '/sign-up/email') tolakSandiLemah(body.password)
      break
    case '/reset-password':
    case '/phone-number/reset-password':
    case '/change-password':
      tolakSandiLemah(body.newPassword)
      break
  }
})

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  hooks: { before: batasiNomorWa, after: hitungPercobaanMasuk },
  // Batas permintaan per IP, disimpan di database (tabel rate_limit) agar berlaku di semua instance
  // serverless Vercel; penyimpanan memori bawaan hanya berlaku per instance sehingga mudah ditembus.
  // Hanya jalur sensitif yang dibatasi (aturan dicocokkan berurutan; '/*': false = sisanya bebas),
  // supaya pemanggilan rutin seperti get-session tidak menulis ke database setiap pindah halaman.
  // Aktif di produksi; untuk mencobanya saat pengembangan, jalankan dengan RATE_LIMIT=aktif.
  // IP dibaca dari x-forwarded-for, yang di Vercel selalu ditimpa oleh Vercel sendiri.
  rateLimit: {
    enabled: process.env.NODE_ENV === 'production' || process.env.RATE_LIMIT === 'aktif',
    storage: 'database',
    customRules: {
      '/sign-in/*': { window: 60, max: 10 },
      '/sign-up/email': { window: 60 * 60, max: 10 },
      '/request-password-reset': { window: 10 * 60, max: 5 },
      '/reset-password': { window: 10 * 60, max: 10 },
      '/phone-number/*': { window: 10 * 60, max: 10 },
      '/is-username-available': { window: 60, max: 20 },
      '/change-password': { window: 10 * 60, max: 5 },
      '/*': false,
    },
  },
  // Sesi disalin ke cookie bertanda tangan selama 5 menit, jadi cek login di setiap pindah halaman
  // (beforeLoad + loader) tidak perlu bertanya ke database (Neon jauh: ±300 ms per query).
  // Konsekuensi: sesi yang dicabut dari perangkat lain (mis. setelah reset sandi) baru ikut
  // berakhir di perangkat ini paling lambat 5 menit kemudian. Keluar di perangkat ini tetap seketika.
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // detik
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: RESET_PASSWORD_EXPIRES_MINUTES * 60, // detik
    // Setelah sandi baru tersimpan, semua sesi login lama akun itu dihapus.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Sengaja TIDAK ditunggu: Better Auth hanya memanggil hook ini bila email terdaftar, jadi
      // menunggu pengiriman akan membuat waktu respons berbeda dan membocorkan akun mana yang ada.
      // sendPasswordResetEmail tidak pernah melempar error (kegagalan dicatat di log server).
      void sendPasswordResetEmail({
        to: user.email,
        name: (user as { username?: string | null }).username ?? null,
        url,
        expiresInMinutes: RESET_PASSWORD_EXPIRES_MINUTES,
      })
    },
  },
  plugins: [
    username({
      // Aturan username guru: huruf kecil, angka, garis bawah; 3–20 karakter.
      // Keunikan dijaga constraint UNIQUE kolom user.username.
      minUsernameLength: 3,
      maxUsernameLength: 20,
      usernameValidator: (value) => /^[a-z0-9_]+$/.test(value),
    }),
    phoneNumber({
      otpLength: 6,
      expiresIn: WA_OTP_EXPIRES_MINUTES * 60, // detik
      allowedAttempts: 3, // salah 3 kali → kode hangus, harus minta kode baru
      // Pemulihan kata sandi hanya untuk nomor yang sudah terverifikasi.
      requireVerification: true,
      phoneNumberValidator: (nomor) => NOMOR_WA_RE.test(nomor),
      // Pengiriman WAJIB ditunggu (promise dikembalikan ke plugin): di Vercel fungsi server dibekukan
      // begitu respons terkirim, jadi panggilan ke Fonnte yang tidak ditunggu bisa tidak pernah jalan.
      // Fungsi kirim tidak pernah melempar error, jadi respons ke browser tetap sama.
      sendOTP: ({ phoneNumber: nomor, code }) => kirimKodeVerifikasiWa(nomor, code, WA_OTP_EXPIRES_MINUTES),
      sendPasswordResetOTP: ({ phoneNumber: nomor, code }) =>
        kirimKodePemulihanWa(nomor, code, WA_OTP_EXPIRES_MINUTES),
    }),
    // Harus paling akhir: meneruskan cookie yang diperbarui Better Auth (termasuk cookie cache sesi
    // di atas) ketika getSession dipanggil dari server function / loader TanStack Start.
    tanstackStartCookies(),
  ],
})
