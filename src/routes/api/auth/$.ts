// /api/auth/*  — handler Better Auth (daftar, masuk, keluar, ambil sesi, pemulihan kata sandi).
// Cookie sesi yang dibuat di sini dibaca kembali oleh requireSession di #/server/require-session.
import { createFileRoute } from '@tanstack/react-router'
import { auth } from '#/server/auth'

// Permintaan tautan pemulihan: Better Auth menulis token hanya bila email terdaftar, sehingga
// jawabannya sedikit lebih lambat untuk akun yang ada. Semua jawaban endpoint ini ditahan sampai
// waktu minimum yang sama agar lama respons tidak bisa dipakai menebak email terdaftar.
const RESET_REQUEST_PATH = '/api/auth/request-password-reset'
const RESET_REQUEST_MIN_MS = 1500

async function post(request: Request): Promise<Response> {
  if (new URL(request.url).pathname !== RESET_REQUEST_PATH) return auth.handler(request)
  const start = Date.now()
  const response = await auth.handler(request)
  const sisa = RESET_REQUEST_MIN_MS - (Date.now() - start)
  if (sisa > 0) await new Promise((r) => setTimeout(r, sisa))
  return response
}

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) => post(request),
    },
  },
})
