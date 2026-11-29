// Tipe & stub API untuk Catat Setoran Harian.
// Bentuknya mengikuti tabel `students` dan `sessions` di PRD; untuk sementara
// semua data adalah data tiruan di memori. Backend (Node.js + Supabase) nanti
// cukup menggantikan isi fungsi di bawah tanpa mengubah halaman.

export type MaterialType = 'surah' | 'jilid' | 'halaman'
export type Attendance = 'hadir' | 'izin' | 'alpha'

export interface Student {
  id: string
  name: string
  level: string
  target: string
  status: 'active' | 'archived'
}

export interface SessionInput {
  studentId: string
  sessionDate: string // YYYY-MM-DD
  // Wajib bila attendance = 'hadir'; boleh null untuk 'izin' / 'alpha'.
  materialType: MaterialType | null
  materialDetail: string | null
  readingScore: number | null
  memorizationScore: number | null
  attendance: Attendance
}

export interface Session extends SessionInput {
  id: string
  createdAt: string
}

const MOCK_STUDENTS: Student[] = [
  { id: 's1', name: 'Aisyah Putri', level: 'Iqro 4', target: 'Lulus Iqro 6', status: 'active' },
  { id: 's2', name: 'Muhammad Fatih', level: 'Juz 30', target: 'Hafal An-Naba', status: 'active' },
  { id: 's3', name: 'Zahra Nabila', level: 'Iqro 2', target: 'Lancar Iqro 3', status: 'active' },
  { id: 's4', name: 'Umar Abdullah', level: 'Al-Qur’an', target: 'Tajwid mad', status: 'active' },
  { id: 's5', name: 'Khadijah Salsabila', level: 'Juz 30', target: 'Hafal Al-Mulk', status: 'active' },
  { id: 's6', name: 'Hasan Ali', level: 'Iqro 5', target: 'Masuk Al-Qur’an', status: 'archived' },
]

const sessions: Session[] = []

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms))

export function todayISO(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

/** GET /api/students?status=active */
export async function listActiveStudents(): Promise<Student[]> {
  await delay()
  return MOCK_STUDENTS.filter((s) => s.status === 'active')
}

/** GET /api/sessions?date=YYYY-MM-DD */
export async function listSessionsByDate(date: string): Promise<Session[]> {
  await delay()
  return sessions.filter((s) => s.sessionDate === date)
}

/** POST /api/sessions */
export async function createSession(input: SessionInput): Promise<Session> {
  await delay()
  const session: Session = {
    ...input,
    id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  }
  sessions.push(session)
  return session
}

/** DELETE /api/sessions/:id — dipakai untuk "Urungkan" tepat setelah menyimpan. */
export async function deleteSession(id: string): Promise<void> {
  await delay()
  const idx = sessions.findIndex((s) => s.id === id)
  if (idx >= 0) sessions.splice(idx, 1)
}
