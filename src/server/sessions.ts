// Validasi & query sesi setoran (Neon + Drizzle) untuk guru yang sedang login.
//
// Neon TIDAK punya Row Level Security: isolasi antar guru dijaga di sini. Setiap fungsi
// menerima teacherId (dari sesi Better Auth) dan SETIAP query/mutasi memfilter
// `sessions.teacher_id = teacherId`. Sebelum insert, kepemilikan murid dicek ke tabel
// `students` dengan filter teacherId yang sama.
// Aturan validasi disamakan dengan constraint tabel `sessions` di #/server/schema.
import { and, asc, desc, eq, gte, lte } from 'drizzle-orm'
import { SESSION_NOTES_MAX, combineTajwid } from '#/lib/score'
import { ASPECTS, ASPECT_NOTES_MAX, hasBreakdownContent } from '#/lib/breakdown'
import type { BreakdownFields } from '#/lib/breakdown'
import type { Attendance, MaterialType, Session, SessionInput, Student } from '#/lib/setoran'
import { db } from '#/server/db'
import { HttpError } from '#/server/http'
import { sessions, students } from '#/server/schema'
import { getStudent } from '#/server/students'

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

  const attendance = (b.attendance ?? 'hadir') as Attendance
  if (!ATTENDANCES.includes(attendance)) errors.attendance = "Kehadiran harus 'hadir', 'izin', atau 'alpha'."
  const hadir = attendance === 'hadir'

  // Catatan Bacaan & Tajwid — semuanya opsional. `tajwidScore` dari body diabaikan:
  // nilai gabungan selalu dihitung server dari makhraj & hukum (lihat createSession).
  const tajwidMakhraj = checkScore(b.tajwidMakhraj, false, 'Nilai makhraj', errors, 'tajwidMakhraj')
  const tajwidHukum = checkScore(b.tajwidHukum, false, 'Nilai hukum bacaan', errors, 'tajwidHukum')
  const readingNotes = checkText(b.readingNotes, 'Catatan kesalahan bacaan', SESSION_NOTES_MAX, errors, 'readingNotes')
  const homework = checkText(b.homework, 'PR / tugas rumah', SESSION_NOTES_MAX, errors, 'homework')

  // Breakdown aspek — semuanya opsional.
  const breakdown = {} as BreakdownFields
  for (const a of ASPECTS) {
    if (a.scoreField) breakdown[a.scoreField] = checkScore(b[a.scoreField], false, `Nilai ${a.label}`, errors, a.scoreField)
    breakdown[a.notesField] = checkText(b[a.notesField], `Catatan ${a.label}`, ASPECT_NOTES_MAX, errors, a.notesField)
  }

  // Materi & nilai Qur'an wajib bila hadir, kecuali setoran berisi aspek breakdown lain (mis. hanya
  // Murojaah atau Bahasa Arab). Form Catat Setoran mewajibkannya saat aspek Ziyadah dipilih.
  const quranRequired = hadir && !hasBreakdownContent({ ...breakdown, tajwidMakhraj, tajwidHukum })

  const materialType = b.materialType
  if (materialType == null || materialType === '') {
    if (quranRequired) errors.materialType = 'Jenis materi wajib dipilih.'
  } else if (!MATERIAL_TYPES.includes(materialType as MaterialType)) {
    errors.materialType = "Jenis materi harus 'surah', 'jilid', atau 'halaman'."
  }

  const materialDetail = typeof b.materialDetail === 'string' ? b.materialDetail.trim() : b.materialDetail
  if (materialDetail == null || materialDetail === '') {
    if (quranRequired) errors.materialDetail = 'Detail materi wajib diisi.'
  } else if (typeof materialDetail !== 'string') {
    errors.materialDetail = 'Detail materi harus berupa teks.'
  } else if (materialDetail.length > MATERIAL_DETAIL_MAX) {
    errors.materialDetail = `Detail materi maksimal ${MATERIAL_DETAIL_MAX} karakter.`
  }

  // Materi Murojaah opsional, tetapi jenis dan detailnya harus diisi bersamaan.
  const murojaahMaterialType = (b.murojaahMaterialType || null) as MaterialType | null
  if (murojaahMaterialType !== null && !MATERIAL_TYPES.includes(murojaahMaterialType)) {
    errors.murojaahMaterialType = "Jenis materi Murojaah harus 'surah', 'jilid', atau 'halaman'."
  }
  const murojaahMaterialDetail = checkText(
    b.murojaahMaterialDetail,
    'Detail materi Murojaah',
    MATERIAL_DETAIL_MAX,
    errors,
    'murojaahMaterialDetail',
  )
  if ((murojaahMaterialType === null) !== (murojaahMaterialDetail === null)) {
    errors.murojaahMaterialDetail ??= 'Jenis dan detail materi Murojaah harus diisi bersamaan.'
  }

  const readingScore = checkScore(b.readingScore, quranRequired, 'Nilai bacaan', errors, 'readingScore')
  const memorizationScore = checkScore(b.memorizationScore, quranRequired, 'Nilai hafalan', errors, 'memorizationScore')

  if (Object.keys(errors).length > 0) throw new ValidationError(errors)

  return {
    studentId: b.studentId as string,
    sessionDate: sessionDate as string,
    attendance,
    materialType: (materialType || null) as MaterialType | null,
    materialDetail: (materialDetail || null) as string | null,
    murojaahMaterialType,
    murojaahMaterialDetail,
    readingScore,
    memorizationScore,
    readingNotes,
    tajwidMakhraj,
    tajwidHukum,
    homework,
    ...breakdown,
  }
}

/** Teks panjang opsional: dipangkas; kosong → null. */
function checkText(
  v: unknown,
  label: string,
  max: number,
  errors: FieldErrors,
  key: keyof SessionInput,
): string | null {
  if (v === undefined || v === null) return null
  if (typeof v !== 'string') {
    errors[key] = `${label} harus berupa teks.`
    return null
  }
  const text = v.trim()
  if (text.length > max) {
    errors[key] = `${label} maksimal ${max} karakter.`
    return null
  }
  return text || null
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
    errors[key] = `${label} harus bilangan bulat 0–100.`
    return null
  }
  if (v < 0 || v > 100) {
    errors[key] = `${label} harus di antara 0–100.`
    return null
  }
  return v
}

// ---------------------------------------------------------------------------
// Query — semuanya tersaring teacherId
// ---------------------------------------------------------------------------
const columns = {
  id: sessions.id,
  studentId: sessions.studentId,
  sessionDate: sessions.sessionDate,
  materialType: sessions.materialType,
  materialDetail: sessions.materialDetail,
  readingScore: sessions.readingScore,
  memorizationScore: sessions.memorizationScore,
  attendance: sessions.attendance,
  readingNotes: sessions.readingNotes,
  tajwidMakhraj: sessions.tajwidMakhraj,
  tajwidHukum: sessions.tajwidHukum,
  tajwidScore: sessions.tajwidScore,
  homework: sessions.homework,
  ziyadahScore: sessions.ziyadahScore,
  ziyadahNotes: sessions.ziyadahNotes,
  murojaahScore: sessions.murojaahScore,
  murojaahNotes: sessions.murojaahNotes,
  murojaahMaterialType: sessions.murojaahMaterialType,
  murojaahMaterialDetail: sessions.murojaahMaterialDetail,
  tajwidNotes: sessions.tajwidNotes,
  tahsinScore: sessions.tahsinScore,
  tahsinNotes: sessions.tahsinNotes,
  arabicNotes: sessions.arabicNotes,
  examPrepScore: sessions.examPrepScore,
  examPrepNotes: sessions.examPrepNotes,
  createdAt: sessions.createdAt,
}

type Row = Omit<Session, 'createdAt'> & { createdAt: Date }

function toSession(r: Row): Session {
  return { ...r, createdAt: r.createdAt.toISOString() }
}

/** Kode error Postgres, baik langsung maupun dibungkus DrizzleQueryError (`cause`). */
function pgCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } }
  const code = e?.code ?? e?.cause?.code
  return typeof code === 'string' ? code : undefined
}

export async function createSession(teacherId: string, input: SessionInput): Promise<Session> {
  // Pastikan murid ada, milik guru ini, dan masih aktif.
  const [student] = await db
    .select({ status: students.status })
    .from(students)
    .where(and(eq(students.id, input.studentId), eq(students.teacherId, teacherId)))
    .limit(1)
  if (!student) throw new HttpError(404, 'Murid tidak ditemukan.')
  if (student.status !== 'active') {
    throw new ValidationError({ studentId: 'Murid sudah diarsipkan.' })
  }

  try {
    const [row] = await db
      .insert(sessions)
      .values({
        teacherId,
        studentId: input.studentId,
        sessionDate: input.sessionDate,
        materialType: input.materialType,
        materialDetail: input.materialDetail,
        readingScore: input.readingScore,
        memorizationScore: input.memorizationScore,
        attendance: input.attendance,
        // Catatan Bacaan & Tajwid disimpan dalam INSERT yang sama dengan data setoran.
        readingNotes: input.readingNotes,
        tajwidMakhraj: input.tajwidMakhraj,
        tajwidHukum: input.tajwidHukum,
        tajwidScore: combineTajwid(input.tajwidMakhraj, input.tajwidHukum),
        homework: input.homework,
        ziyadahScore: input.ziyadahScore,
        ziyadahNotes: input.ziyadahNotes,
        murojaahScore: input.murojaahScore,
        murojaahNotes: input.murojaahNotes,
        murojaahMaterialType: input.murojaahMaterialType,
        murojaahMaterialDetail: input.murojaahMaterialDetail,
        tajwidNotes: input.tajwidNotes,
        tahsinScore: input.tahsinScore,
        tahsinNotes: input.tahsinNotes,
        arabicNotes: input.arabicNotes,
        examPrepScore: input.examPrepScore,
        examPrepNotes: input.examPrepNotes,
      })
      .returning(columns)
    return toSession(row)
  } catch (err) {
    // 23503 FK / 23514 check: data lolos validasi tapi ditolak DB (mis. murid baru dihapus)
    if (pgCode(err) === '23503') throw new HttpError(404, 'Murid tidak ditemukan.')
    if (pgCode(err) === '23514') throw new HttpError(422, 'Data setoran ditolak database.')
    throw err
  }
}

export async function listSessionsByDate(teacherId: string, date: string): Promise<Session[]> {
  const rows = await db
    .select(columns)
    .from(sessions)
    .where(and(eq(sessions.teacherId, teacherId), eq(sessions.sessionDate, date)))
    .orderBy(asc(sessions.createdAt))
  return rows.map(toSession)
}

/**
 * Satu setoran milik guru ini. Bila `studentId` diberikan, setoran juga harus milik murid
 * itu (dipakai halaman detail /murid/:id/sesi/:sesiId). Selain itu → 404.
 */
export async function getSessionById(teacherId: string, id: string, studentId?: string): Promise<Session> {
  if (!isUuid(id) || (studentId !== undefined && !isUuid(studentId))) {
    throw new HttpError(404, 'Setoran tidak ditemukan.')
  }
  const conditions = [eq(sessions.id, id), eq(sessions.teacherId, teacherId)]
  if (studentId !== undefined) conditions.push(eq(sessions.studentId, studentId))
  const [row] = await db
    .select(columns)
    .from(sessions)
    .where(and(...conditions))
    .limit(1)
  if (!row) throw new HttpError(404, 'Setoran tidak ditemukan.')
  return toSession(row)
}

export async function deleteSession(teacherId: string, id: string): Promise<void> {
  const deleted = await db
    .delete(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.teacherId, teacherId)))
    .returning({ id: sessions.id })
  if (deleted.length === 0) throw new HttpError(404, 'Setoran tidak ditemukan.')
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
  student: Student
  sessions: Session[]
  hasMore: boolean
  nextOffset: number | null
}

/** Riwayat setoran satu murid, terbaru dulu. Termasuk murid yang sudah diarsipkan. */
export async function listStudentHistory(
  teacherId: string,
  studentId: string,
  q: HistoryQuery,
): Promise<StudentHistory> {
  const student = await getStudent(teacherId, studentId) // 404 bila bukan milik guru ini

  const conditions = [eq(sessions.teacherId, teacherId), eq(sessions.studentId, studentId)]
  if (q.from) conditions.push(gte(sessions.sessionDate, q.from))
  if (q.to) conditions.push(lte(sessions.sessionDate, q.to))

  // Ambil satu baris ekstra untuk tahu apakah masih ada halaman berikutnya.
  const rows = await db
    .select(columns)
    .from(sessions)
    .where(and(...conditions))
    .orderBy(desc(sessions.sessionDate), desc(sessions.createdAt))
    .limit(q.limit + 1)
    .offset(q.offset)

  const hasMore = rows.length > q.limit
  return {
    student,
    sessions: rows.slice(0, q.limit).map(toSession),
    hasMore,
    nextOffset: hasMore ? q.offset + q.limit : null,
  }
}
