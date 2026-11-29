// Query murid untuk guru yang sedang login.
import type { Student } from '#/lib/setoran'
import { HttpError } from '#/server/supabase'
import type { TeacherContext } from '#/server/supabase'

export type StudentStatusFilter = 'active' | 'archived' | 'all'

interface StudentRow {
  id: string
  name: string
  level: string
  target: string
  status: 'active' | 'archived'
}

export function parseStatusFilter(raw: string | null): StudentStatusFilter {
  if (raw === null || raw === '' || raw === 'active') return 'active'
  if (raw === 'archived' || raw === 'all') return raw
  throw new HttpError(400, "Parameter status harus 'active', 'archived', atau 'all'.")
}

export async function listStudents(
  { supabase, teacherId }: TeacherContext,
  status: StudentStatusFilter = 'active',
): Promise<Student[]> {
  let query = supabase
    .from('students')
    .select('id, name, level, target, status')
    .eq('teacher_id', teacherId) // eksplisit, juga saat RLS aktif
    .order('name', { ascending: true })

  if (status !== 'all') query = query.eq('status', status)

  const { data, error } = await query
  if (error) throw new Error(`listStudents: ${error.message}`)
  return (data as StudentRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    level: r.level,
    target: r.target,
    status: r.status,
  }))
}
