// Penjaga sesi terpusat untuk SEMUA akses data murid & setoran.
//
// Aturan isolasi data (Neon tidak punya RLS, jadi ini satu-satunya pagar):
// - Identitas guru HANYA berasal dari sesi Better Auth di cookie request.
// - JANGAN pernah memakai teacher_id dari body, query string, atau parameter URL.
// - Setiap fungsi di #/server/students dan #/server/sessions menerima `session.user.id`
//   dan memasukkannya ke kondisi WHERE (baca) atau nilai teacherId (tulis).
import { auth } from '#/server/auth'
import { HttpError } from '#/server/http'
import { isAdmin } from '#/server/kunci-login'

export type ActiveSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>

/**
 * Kembalikan sesi aktif, atau lempar HttpError 401 bila tidak ada / tidak valid.
 * Terima `Request` (server route API) atau `Headers` (server function / loader).
 */
export async function requireSession(source: Request | Headers): Promise<ActiveSession> {
  const headers = source instanceof Request ? source.headers : source
  const session = await auth.api.getSession({ headers })
  if (!session) throw new HttpError(401, 'Butuh login.')
  return session
}

/** Seperti requireSession, tetapi hanya untuk admin (user.role = 'admin'); selain itu 403. */
export async function requireAdmin(source: Request | Headers): Promise<ActiveSession> {
  const session = await requireSession(source)
  // Peran dibaca langsung dari database (bukan dari cookie cache sesi), jadi pencabutan
  // peran admin langsung berlaku.
  if (!(await isAdmin(session.user.id))) throw new HttpError(403, 'Halaman ini khusus admin.')
  return session
}
