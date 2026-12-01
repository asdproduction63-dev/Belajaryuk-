// Progres murid: SATU aturan status perkembangan (computeProgress) yang dipakai di
// daftar progres, sorotan, dan halaman progres per murid.
//
// Neon tidak punya RLS: semua query di sini memfilter teacher_id = guru yang login
// (teacherId dari requireSession). Murid guru lain / tidak ada → 404.
import { and, asc, desc, eq, isNotNull, isNull, ne, or } from 'drizzle-orm'
import type {
  ProgressInfo,
  ProgressSession,
  ProgressSort,
  ProgressStatus,
  ScoredSession,
  StudentProgress,
  StudentProgressDetail,
} from '#/lib/progres'
import { PROGRESS_STATUSES } from '#/lib/progres'
import { db } from '#/server/db'
import { HttpError } from '#/server/http'
import { sessions, students } from '#/server/schema'
import { getStudent } from '#/server/students'

// ---------------------------------------------------------------------------
// Aturan status
// ---------------------------------------------------------------------------
/** Ambang selisih (poin) antara sesi terakhir dan sesi sebelumnya. */
export const PROGRESS_THRESHOLD = 5
/** Jumlah maksimal sesi terakhir yang diperhitungkan. */
export const PROGRESS_WINDOW = 3

const COMPONENT_LABEL = { reading: 'bacaan', memorization: 'hafalan', tajwid: 'tajwid' } as const
type Component = keyof typeof COMPONENT_LABEL

/**
 * Nilai satu sesi = rata-rata reading_score, memorization_score, tajwid_score yang terisi
 * (kolom kosong diabaikan), dibulatkan ke bilangan bulat. Tidak ada nilai sama sekali → null.
 */
export function sessionScore(s: Pick<ScoredSession, 'reading' | 'memorization' | 'tajwid'>): number | null {
  const values = [s.reading, s.memorization, s.tajwid].filter((v): v is number => v !== null)
  if (values.length === 0) return null
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length)
}

/**
 * Status perkembangan seorang murid dari sesi-sesinya (urutan masukan bebas):
 * 1. buang sesi `alpha` dan sesi tanpa nilai;
 * 2. urutkan terbaru dulu (tanggal sesi, lalu waktu dicatat), ambil maksimal 3;
 * 3. kurang dari 2 sesi bernilai → `belum_ada_data`;
 * 4. selisih = nilai sesi terakhir − nilai sesi sebelumnya:
 *    ≥ +5 → `maju`, ≤ −5 → `perlu_perhatian`, selebihnya → `stabil`.
 */
export function computeProgress(all: ScoredSession[]): ProgressInfo {
  const recent = all
    .filter((s) => s.attendance !== 'alpha')
    .map((s) => ({ ...s, score: sessionScore(s) }))
    .filter((s): s is ScoredSession & { score: number } => s.score !== null)
    .sort((a, b) => (a.sessionDate === b.sessionDate ? cmp(b.createdAt, a.createdAt) : cmp(b.sessionDate, a.sessionDate)))
    .slice(0, PROGRESS_WINDOW)

  const [last, prev] = recent
  const base = {
    lastScore: last?.score ?? null,
    lastSessionDate: last?.sessionDate ?? null,
    recentScores: recent.map((s) => s.score),
  }
  if (!last || !prev) {
    return {
      ...base,
      status: 'belum_ada_data',
      delta: null,
      reason: last
        ? 'Baru 1 sesi bernilai; status muncul setelah minimal 2 sesi.'
        : 'Belum ada sesi bernilai.',
    }
  }

  const delta = last.score - prev.score
  const status: ProgressStatus =
    delta >= PROGRESS_THRESHOLD ? 'maju' : delta <= -PROGRESS_THRESHOLD ? 'perlu_perhatian' : 'stabil'
  return { ...base, status, delta, reason: explain(status, delta, last, prev) }
}

/** Alasan singkat dalam bahasa sehari-hari, mis. "Nilai bacaan turun 8 poin dibanding sesi sebelumnya." */
function explain(status: ProgressStatus, delta: number, last: ScoredSession, prev: ScoredSession): string {
  const turun = status === 'perlu_perhatian'
  if (status === 'stabil') {
    return `Nilai relatif stabil (${formatDelta(delta)} poin dibanding sesi sebelumnya).`
  }
  // Rinci per komponen yang terisi di kedua sesi dan bergerak searah status.
  const parts = (Object.keys(COMPONENT_LABEL) as Component[])
    .map((k) => ({ k, d: last[k] !== null && prev[k] !== null ? last[k]! - prev[k]! : null }))
    .filter((x): x is { k: Component; d: number } => x.d !== null && (turun ? x.d < 0 : x.d > 0))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    .slice(0, 2)
  const verb = turun ? 'turun' : 'naik'
  if (parts.length === 0) return `Nilai rata-rata ${verb} ${Math.abs(delta)} poin dibanding sesi sebelumnya.`
  const text = parts.map((p, i) => `${i === 0 ? 'Nilai ' : ''}${COMPONENT_LABEL[p.k]} ${verb} ${Math.abs(p.d)} poin`)
  return `${text.join(' dan ')} dibanding sesi sebelumnya.`
}

function formatDelta(d: number) {
  return d > 0 ? `+${d}` : String(d)
}

function cmp(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

// ---------------------------------------------------------------------------
// Query — semuanya tersaring teacherId
// ---------------------------------------------------------------------------
const scoredColumns = {
  id: sessions.id,
  studentId: sessions.studentId,
  sessionDate: sessions.sessionDate,
  attendance: sessions.attendance,
  reading: sessions.readingScore,
  memorization: sessions.memorizationScore,
  tajwid: sessions.tajwidScore,
  createdAt: sessions.createdAt,
}

function toScored(r: { createdAt: Date } & Omit<ScoredSession, 'createdAt'> & { studentId: string }) {
  return { ...r, createdAt: r.createdAt.toISOString() }
}

export function parseProgressQuery(params: URLSearchParams): { sort: ProgressSort; status: ProgressStatus | null } {
  const sort = params.get('sort') ?? 'name_asc'
  if (sort !== 'name_asc' && sort !== 'name_desc') {
    throw new HttpError(400, "Parameter sort harus 'name_asc' atau 'name_desc'.")
  }
  const status = params.get('status')
  if (status !== null && status !== '' && !PROGRESS_STATUSES.includes(status as ProgressStatus)) {
    throw new HttpError(400, `Parameter status harus salah satu dari: ${PROGRESS_STATUSES.join(', ')}.`)
  }
  return { sort, status: (status || null) as ProgressStatus | null }
}

/**
 * Semua murid AKTIF (archived_at kosong) milik guru, masing-masing dengan status progres.
 * `status` opsional menyaring hasil (mis. hanya 'perlu_perhatian').
 */
export async function listProgress(
  teacherId: string,
  { sort = 'name_asc', status = null }: { sort?: ProgressSort; status?: ProgressStatus | null } = {},
): Promise<StudentProgress[]> {
  const [mine, scored] = await Promise.all([
    db
      .select({ id: students.id, name: students.name, level: students.level })
      .from(students)
      .where(and(eq(students.teacherId, teacherId), isNull(students.archivedAt)))
      .orderBy(sort === 'name_desc' ? desc(students.name) : asc(students.name)),
    // Hanya sesi yang bisa ikut dihitung: bukan alpha dan punya minimal satu nilai.
    db
      .select(scoredColumns)
      .from(sessions)
      .innerJoin(students, eq(students.id, sessions.studentId))
      .where(
        and(
          eq(sessions.teacherId, teacherId),
          eq(students.teacherId, teacherId),
          isNull(students.archivedAt),
          ne(sessions.attendance, 'alpha'),
          or(isNotNull(sessions.readingScore), isNotNull(sessions.memorizationScore), isNotNull(sessions.tajwidScore)),
        ),
      ),
  ])

  const byStudent = new Map<string, ScoredSession[]>()
  for (const r of scored) {
    const list = byStudent.get(r.studentId) ?? []
    list.push(toScored(r))
    byStudent.set(r.studentId, list)
  }

  const result = mine.map((s) => ({
    id: s.id,
    name: s.name,
    level: s.level ?? '',
    progress: computeProgress(byStudent.get(s.id) ?? []),
  }))
  return status ? result.filter((s) => s.progress.status === status) : result
}

/** Progres satu murid (aktif maupun terarsip) + semua sesinya, terbaru → terlama. */
export async function getStudentProgress(teacherId: string, studentId: string): Promise<StudentProgressDetail> {
  const student = await getStudent(teacherId, studentId) // 404 bila bukan milik guru ini
  const rows = await db
    .select({
      ...scoredColumns,
      materialType: sessions.materialType,
      materialDetail: sessions.materialDetail,
    })
    .from(sessions)
    .where(and(eq(sessions.teacherId, teacherId), eq(sessions.studentId, studentId)))
    .orderBy(desc(sessions.sessionDate), desc(sessions.createdAt))

  const list: ProgressSession[] = rows.map((r) => {
    const s = toScored(r)
    return { ...s, materialType: r.materialType, materialDetail: r.materialDetail, score: sessionScore(s) }
  })
  return { student, progress: computeProgress(list), sessions: list }
}
