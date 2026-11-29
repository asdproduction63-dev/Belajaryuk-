// Validasi & query sesi setoran untuk guru yang sedang login.
// Aturan validasi disamakan dengan constraint di migrasi
// supabase/migrations/20261128000000_create_students_and_sessions.sql.
import type { Attendance, MaterialType, Session, SessionInput } from '#/lib/setoran'
import { HttpError } from '#/server/supabase'
import type { TeacherContext } from '#/server/supabase'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MATERIAL_TYPES: MaterialType[] = ['surah', 'jilid', 'halaman']
const ATTENDANCES: Attendance[] = ['hadir', 'izin', 'alpha']
const MATERIAL_DETAIL_MAX = 200

export type FieldErrors = Partial<Record<keyof SessionInput, string>>

export class ValidationError extends HttpError {
  constructor(public fields: FieldErrors) {
    super(422, 'Data setoran belum lengkap atau tidak valid.')
  }
}

export function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function isUuid(s: unknown): s is string {
  return typeof s === 'string' && UUID_RE.test(s)
}

/** Validasi body POST /api/sessions. Melempar ValidationError (422) berisi pesan per field. */
export function validateSessionInput(body: unknown, today: string): SessionInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Body harus berupa objek JSON.')
  }
  const b = body as Record<string, unknown>
  const errors: FieldErrors = {}

  if (!isUuid(b.studentId)) errors.studentId = 'Murid wajib dipilih.'

  const sessionDate = b.sessionDate ?? today
  if (!isValidDate(sessionDate)) errors.sessionDate = 'Tanggal harus berformat YYYY-MM-DD.'
  else if (sessionDate > addDays(today, 1)) errors.sessionDate = 'Tanggal sesi tidak boleh di masa depan.'

  const attendance = (b.attendance ?? 'hadir') as Attendance
  if (!ATTENDANCES.includes(attendance)) errors.attendance = "Kehadiran harus 'hadir', 'izin', atau 'alpha'."
  const hadir = attendance === 'hadir'

  const materialType = b.materialType
  if (materialType == null || materialType === '') {
    if (hadir) errors.materialType = 'Jenis materi wajib dipilih.'
  } else if (!MATERIAL_TYPES.includes(materialType as MaterialType)) {
    errors.materialType = "Jenis materi harus 'surah', 'jilid', atau 'halaman'."
  }

  const materialDetail = typeof b.materialDetail === 'string' ? b.materialDetail.trim() : b.materialDetail
  if (materialDetail == null || materialDetail === '') {
    if (hadir) errors.materialDetail = 'Detail materi wajib diisi.'
  } else if (typeof materialDetail !== 'string') {
    errors.materialDetail = 'Detail materi harus berupa teks.'
  } else if (materialDetail.length > MATERIAL_DETAIL_MAX) {
    errors.materialDetail = `Detail materi maksimal ${MATERIAL_DETAIL_MAX} karakter.`
  }

  const readingScore = checkScore(b.readingScore, hadir, 'Nilai bacaan', errors, 'readingScore')
  const memorizationScore = checkScore(b.memorizationScore, hadir, 'Nilai hafalan', errors, 'memorizationScore')

  if (Object.keys(errors).length > 0) throw new ValidationError(errors)

  return {
    studentId: b.studentId as string,
    sessionDate: sessionDate as string,
    attendance,
    materialType: (materialType || null) as MaterialType | null,
    materialDetail: (materialDetail || null) as string | null,
    readingScore,
    memorizationScore,
  }
}

function checkScore(
  v: unknown,
  required: boolean,
  label: string,
  errors: FieldErrors,
  key: keyof SessionInput,
): number | null {
  if (v === undefined || v === null || v === '') {
    if (required) errors[key] = `${label} wajib diisi.`
    return null
  }
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    errors[key] = `${label} harus bilangan bulat.`
    return null
  }
  if (v < 0 || v > 100) {
    errors[key] = `${label} harus di antara 0–100.`
    return null
  }
  return v
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------
const SESSION_COLUMNS =
  'id, student_id, session_date, material_type, material_detail, reading_score, memorization_score, attendance, created_at'

interface SessionRow {
  id: string
  student_id: string
  session_date: string
  material_type: MaterialType | null
  material_detail: string | null
  reading_score: number | null
  memorization_score: number | null
  attendance: Attendance
  created_at: string
}

function toSession(r: SessionRow): Session {
  return {
    id: r.id,
    studentId: r.student_id,
    sessionDate: r.session_date,
    materialType: r.material_type,
    materialDetail: r.material_detail,
    readingScore: r.reading_score,
    memorizationScore: r.memorization_score,
    attendance: r.attendance,
    createdAt: r.created_at,
  }
}

export async function createSession(
  { supabase, teacherId }: TeacherContext,
  input: SessionInput,
): Promise<Session> {
  // Pastikan murid ada, milik guru ini, dan masih aktif.
  const { data: student, error: sErr } = await supabase
    .from('students')
    .select('id, status')
    .eq('id', input.studentId)
    .eq('teacher_id', teacherId)
    .maybeSingle()
  if (sErr) throw new Error(`createSession/student: ${sErr.message}`)
  if (!student) throw new HttpError(404, 'Murid tidak ditemukan.')
  if (student.status !== 'active') {
    throw new ValidationError({ studentId: 'Murid sudah diarsipkan.' })
  }

  const { data, error } = await supabase
    .from('sessions')
    .insert({
      teacher_id: teacherId,
      student_id: input.studentId,
      session_date: input.sessionDate,
      material_type: input.materialType,
      material_detail: input.materialDetail,
      reading_score: input.readingScore,
      memorization_score: input.memorizationScore,
      attendance: input.attendance,
    })
    .select(SESSION_COLUMNS)
    .single()

  if (error) {
    // 23503 FK / 23514 check: data lolos validasi tapi ditolak DB (mis. murid baru dihapus)
    if (error.code === '23503') throw new HttpError(404, 'Murid tidak ditemukan.')
    if (error.code === '23514') throw new HttpError(422, 'Data setoran ditolak database.')
    throw new Error(`createSession/insert: ${error.message}`)
  }
  return toSession(data as SessionRow)
}

export async function listSessionsByDate(
  { supabase, teacherId }: TeacherContext,
  date: string,
): Promise<Session[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select(SESSION_COLUMNS)
    .eq('teacher_id', teacherId)
    .eq('session_date', date)
    .order('created_at', { ascending: true })
  if (error) throw new Error(`listSessionsByDate: ${error.message}`)
  return (data as SessionRow[]).map(toSession)
}

export async function deleteSession({ supabase, teacherId }: TeacherContext, id: string): Promise<void> {
  const { data, error } = await supabase
    .from('sessions')
    .delete()
    .eq('id', id)
    .eq('teacher_id', teacherId)
    .select('id')
  if (error) throw new Error(`deleteSession: ${error.message}`)
  if (!data || data.length === 0) throw new HttpError(404, 'Setoran tidak ditemukan.')
}

// ---------------------------------------------------------------------------
// Riwayat setoran per murid
// ---------------------------------------------------------------------------
export const HISTORY_LIMIT_DEFAULT = 30
export const HISTORY_LIMIT_MAX = 100

export interface HistoryQuery {
  from: string | null // YYYY-MM-DD, inklusif
  to: string | null // YYYY-MM-DD, inklusif
  limit: number
  offset: number
}

export function parseHistoryQuery(params: URLSearchParams): HistoryQuery {
  const from = params.get('from')
  const to = params.get('to')
  if (from !== null && !isValidDate(from)) throw new HttpError(400, 'Parameter from harus berformat YYYY-MM-DD.')
  if (to !== null && !isValidDate(to)) throw new HttpError(400, 'Parameter to harus berformat YYYY-MM-DD.')
  if (from && to && from > to) throw new HttpError(400, 'Parameter from tidak boleh setelah to.')

  const limit = parseIntParam(params.get('limit'), HISTORY_LIMIT_DEFAULT, 'limit')
  const offset = parseIntParam(params.get('offset'), 0, 'offset')
  if (limit < 1 || limit > HISTORY_LIMIT_MAX)
    throw new HttpError(400, `Parameter limit harus 1–${HISTORY_LIMIT_MAX}.`)
  if (offset < 0) throw new HttpError(400, 'Parameter offset tidak boleh negatif.')
  return { from, to, limit, offset }
}

function parseIntParam(raw: string | null, fallback: number, name: string): number {
  if (raw === null || raw === '') return fallback
  if (!/^-?\d+$/.test(raw)) throw new HttpError(400, `Parameter ${name} harus bilangan bulat.`)
  return Number(raw)
}

export interface StudentHistory {
  student: { id: string; name: string; level: string; target: string; status: 'active' | 'archived' }
  sessions: Session[]
  hasMore: boolean
  nextOffset: number | null
}

/** Riwayat setoran satu murid, terbaru dulu. Termasuk murid yang sudah diarsipkan. */
export async function listStudentHistory(
  { supabase, teacherId }: TeacherContext,
  studentId: string,
  q: HistoryQuery,
): Promise<StudentHistory> {
  const { data: student, error: sErr } = await supabase
    .from('students')
    .select('id, name, level, target, status')
    .eq('id', studentId)
    .eq('teacher_id', teacherId)
    .maybeSingle()
  if (sErr) throw new Error(`listStudentHistory/student: ${sErr.message}`)
  if (!student) throw new HttpError(404, 'Murid tidak ditemukan.')

  let query = supabase
    .from('sessions')
    .select(SESSION_COLUMNS)
    .eq('teacher_id', teacherId)
    .eq('student_id', studentId)
  if (q.from) query = query.gte('session_date', q.from)
  if (q.to) query = query.lte('session_date', q.to)

  // Ambil satu baris ekstra untuk tahu apakah masih ada halaman berikutnya.
  const { data, error } = await query
    .order('session_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(q.offset, q.offset + q.limit)
  if (error) throw new Error(`listStudentHistory/sessions: ${error.message}`)

  const rows = data as SessionRow[]
  const hasMore = rows.length > q.limit
  return {
    student: student as StudentHistory['student'],
    sessions: rows.slice(0, q.limit).map(toSession),
    hasMore,
    nextOffset: hasMore ? q.offset + q.limit : null,
  }
}
