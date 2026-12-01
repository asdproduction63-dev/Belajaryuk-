// Data murid (Neon + Drizzle) untuk guru yang sedang login.
//
// Neon TIDAK punya Row Level Security: isolasi antar guru sepenuhnya dijaga di sini.
// Setiap fungsi menerima teacherId = session.user.id (dari requireSession di
// #/server/require-session) dan SETIAP query/mutasi memfilter `students.teacher_id`.
// teacherId TIDAK PERNAH diambil dari body, query string, atau parameter URL.
// Murid milik guru lain diperlakukan sama dengan murid yang tidak ada (404).
import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import { checkName, checkNewStudent, checkOptional } from '#/lib/murid-validation'
import type { StudentFieldErrors, StudentInput } from '#/lib/murid-validation'
import type { Student } from '#/lib/setoran'
import { db } from '#/server/db'
import { HttpError } from '#/server/http'
import { students } from '#/server/schema'
import type { StudentStatus } from '#/server/schema'

export type StudentStatusFilter = StudentStatus | 'all'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class StudentValidationError extends HttpError {
  constructor(public fields: StudentFieldErrors) {
    super(422, 'Data murid belum lengkap atau tidak valid.')
  }
}

const columns = {
  id: students.id,
  name: students.name,
  level: students.level,
  target: students.target,
  phone: students.phone,
  notes: students.notes,
  status: students.status,
  archivedAt: students.archivedAt,
  createdAt: students.createdAt,
}

type Row = {
  id: string
  name: string
  level: string | null
  target: string | null
  phone: string | null
  notes: string | null
  status: StudentStatus
  archivedAt: Date | null
  createdAt: Date
}

// Kontrak API (#/lib/setoran) memakai string kosong untuk kolom opsional yang belum diisi.
function toStudent(r: Row): Student {
  return {
    id: r.id,
    name: r.name,
    level: r.level ?? '',
    target: r.target ?? '',
    phone: r.phone ?? '',
    notes: r.notes ?? '',
    status: r.status,
    archivedAt: r.archivedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }
}

/** Kondisi kepemilikan: dipakai di semua query satu-murid. */
function ownedBy(teacherId: string, id: string) {
  return and(eq(students.id, id), eq(students.teacherId, teacherId))
}

export function assertStudentId(id: string): void {
  // id bukan UUID → pasti tidak ada (sekaligus mencegah error cast di Postgres).
  if (!UUID_RE.test(id)) throw new HttpError(404, 'Murid tidak ditemukan.')
}

export function parseStatusFilter(raw: string | null): StudentStatusFilter {
  if (raw === null || raw === '' || raw === 'active') return 'active'
  if (raw === 'archived' || raw === 'all') return raw
  throw new HttpError(400, "Parameter status harus 'active', 'archived', atau 'all'.")
}

// ---------------------------------------------------------------------------
// Validasi (aturannya di #/lib/murid-validation, sama dengan yang dipakai form)
// ---------------------------------------------------------------------------

/**
 * Body POST: name wajib (1–100); level, target, phone, notes opsional.
 * Field lain (termasuk teacherId/teacher_id/status) SENGAJA diabaikan:
 * pemilik selalu dari sesi, status selalu 'active' saat dibuat.
 */
export function validateNewStudent(body: Record<string, unknown>): StudentInput {
  const { input, errors } = checkNewStudent(body)
  if (Object.keys(errors).length > 0) throw new StudentValidationError(errors)
  return input
}

/** Body PATCH: hanya field yang dikirim yang diubah. Status diubah lewat arsip/kembalikan. */
export function validateStudentPatch(body: Record<string, unknown>): Partial<StudentInput> {
  const errors: StudentFieldErrors = {}
  const patch: Partial<StudentInput> = {}
  if ('name' in body) patch.name = checkName(body.name, errors)
  for (const key of ['level', 'target', 'phone', 'notes'] as const) {
    if (key in body) patch[key] = checkOptional(body[key], key, errors)
  }
  if (Object.keys(errors).length > 0) throw new StudentValidationError(errors)
  if (Object.keys(patch).length === 0) {
    throw new HttpError(400, 'Kirim minimal satu dari: name, level, target, phone, notes.')
  }
  return patch
}

// ---------------------------------------------------------------------------
// Query & mutasi — semuanya tersaring teacherId (= session.user.id)
// ---------------------------------------------------------------------------
/**
 * Daftar murid milik guru. Penanda arsip = kolom archived_at:
 * - 'active'   → archived_at kosong
 * - 'archived' → archived_at terisi (urut terbaru diarsipkan dulu)
 * Kolom `status` selalu diisi selaras oleh setStudentStatus.
 */
export async function listStudents(teacherId: string, status: StudentStatusFilter = 'active'): Promise<Student[]> {
  const mine = eq(students.teacherId, teacherId)
  if (status === 'archived') {
    const rows = await db
      .select(columns)
      .from(students)
      .where(and(mine, isNotNull(students.archivedAt)))
      .orderBy(desc(students.archivedAt), asc(students.name))
    return rows.map(toStudent)
  }
  const where = status === 'all' ? mine : and(mine, isNull(students.archivedAt))
  const rows = await db.select(columns).from(students).where(where).orderBy(asc(students.name))
  return rows.map(toStudent)
}

export async function createStudent(teacherId: string, input: StudentInput): Promise<Student> {
  const [row] = await db
    .insert(students)
    .values({
      teacherId, // dari sesi, bukan dari body
      name: input.name,
      level: input.level,
      target: input.target,
      phone: input.phone,
      notes: input.notes,
      status: 'active',
    })
    .returning(columns)
  return toStudent(row)
}

export async function getStudent(teacherId: string, id: string): Promise<Student> {
  assertStudentId(id)
  const [row] = await db.select(columns).from(students).where(ownedBy(teacherId, id)).limit(1)
  if (!row) throw new HttpError(404, 'Murid tidak ditemukan.')
  return toStudent(row)
}

export async function updateStudent(
  teacherId: string,
  id: string,
  patch: Partial<StudentInput>,
): Promise<Student> {
  assertStudentId(id)
  const [row] = await db.update(students).set(patch).where(ownedBy(teacherId, id)).returning(columns)
  if (!row) throw new HttpError(404, 'Murid tidak ditemukan.')
  return toStudent(row)
}

/** Arsip / kembalikan dari arsip. Idempoten: mengulang ke status yang sama tetap 200. */
export async function setStudentStatus(teacherId: string, id: string, status: StudentStatus): Promise<Student> {
  assertStudentId(id)
  const [row] = await db
    .update(students)
    .set({ status, archivedAt: status === 'archived' ? new Date() : null })
    .where(ownedBy(teacherId, id))
    .returning(columns)
  if (!row) throw new HttpError(404, 'Murid tidak ditemukan.')
  return toStudent(row)
}
