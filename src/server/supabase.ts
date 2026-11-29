// Klien Supabase untuk server route. Hanya diimpor dari kode server.
//
// Autentikasi:
// - Normal: request membawa `Authorization: Bearer <access_token Supabase>`.
//   Token diverifikasi, lalu query berjalan sebagai guru tersebut sehingga
//   Row Level Security di database ikut menjaga isolasi data.
// - Mode dev (sebelum fitur Daftar Akun ada): bila tanpa token DAN
//   NODE_ENV !== 'production' DAN `DEV_TEACHER_ID` + `SUPABASE_SERVICE_ROLE_KEY`
//   diisi, server bertindak sebagai guru demo tersebut. Service role melewati
//   RLS, jadi setiap query WAJIB tetap memfilter `teacher_id` secara eksplisit.
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface TeacherContext {
  supabase: SupabaseClient
  teacherId: string
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

function env(name: string): string | undefined {
  const v = process.env[name]
  return v && v.trim() !== '' ? v : undefined
}

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } }

export async function getTeacherContext(request: Request): Promise<TeacherContext> {
  const url = env('SUPABASE_URL')
  const anonKey = env('SUPABASE_ANON_KEY')
  if (!url || !anonKey) {
    throw new HttpError(500, 'Server belum dikonfigurasi (SUPABASE_URL / SUPABASE_ANON_KEY).')
  }

  const header = request.headers.get('authorization') ?? ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''

  if (token) {
    const supabase = createClient(url, anonKey, {
      ...clientOptions,
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data.user) throw new HttpError(401, 'Sesi tidak valid. Silakan masuk lagi.')
    return { supabase, teacherId: data.user.id }
  }

  const devTeacherId = env('DEV_TEACHER_ID')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  if (process.env.NODE_ENV !== 'production' && devTeacherId && serviceKey) {
    return { supabase: createClient(url, serviceKey, clientOptions), teacherId: devTeacherId }
  }

  throw new HttpError(401, 'Butuh login.')
}

export function json(data: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...init?.headers },
  })
}

/** Ubah error apa pun menjadi respons JSON `{ error }` tanpa membocorkan detail internal. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    const fields = 'fields' in err ? (err as { fields: unknown }).fields : undefined
    return json(fields ? { error: err.message, fields } : { error: err.message }, { status: err.status })
  }
  console.error('[api] unexpected error', err)
  return json({ error: 'Terjadi kesalahan di server.' }, { status: 500 })
}
