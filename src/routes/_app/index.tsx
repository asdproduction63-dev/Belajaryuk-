import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useMemo, useRef, useState } from 'react'
import { SessionApiError, createSession, deleteSession, loadSetoranHarian, todayISO } from '#/lib/setoran'
import type { SessionFieldErrors } from '#/lib/setoran'
import { EMPTY_TAJWID_NOTES, TajwidNotesForm, checkTajwidNotes } from '#/components/TajwidNotesForm'
import type { TajwidNotesValues } from '#/components/TajwidNotesForm'
import { StudentPicker } from '#/components/StudentPicker'
import { ScoreForm } from '#/components/ScoreForm'
import type { ScoreValues } from '#/components/ScoreForm'
import { validateScore } from '#/lib/score'
import { MaterialPicker } from '#/components/MaterialPicker'
import { DEFAULT_MATERIAL, resolveMaterial } from '#/lib/materi'
import type { MaterialValue } from '#/lib/materi'
import { SaveToast } from '#/components/SaveToast'
import type { SaveToastData } from '#/components/SaveToast'
import type { Session, Student } from '#/lib/setoran'

export const Route = createFileRoute('/_app/')({
  // Data dari Neon, tersaring guru yang login (lihat loadSetoranHarian → requireSession).
  loader: async () => {
    const date = todayISO()
    const { students, sessions } = await loadSetoranHarian({ data: date })
    return { date, students, sessions }
  },
  component: CatatSetoranPage,
})

const EMPTY_SCORES: ScoreValues = { reading: '', memorization: '' }

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function CatatSetoranPage() {
  const { date, students, sessions: initialSessions } = Route.useLoaderData()
  const [sessions, setSessions] = useState<Session[]>(initialSessions)
  const [selectedId, setSelectedId] = useState<string | null>(students[0]?.id ?? null)
  const [scores, setScores] = useState<ScoreValues>(EMPTY_SCORES)
  const [showErrors, setShowErrors] = useState(false)
  const [material, setMaterial] = useState<MaterialValue>(DEFAULT_MATERIAL)
  const [tajwid, setTajwid] = useState<TajwidNotesValues>(EMPTY_TAJWID_NOTES)
  const [serverErrors, setServerErrors] = useState<SessionFieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [toast, setToast] = useState<SaveToastData | null>(null)
  const formRef = useRef<HTMLElement>(null)

  const doneIds = useMemo(() => new Set(sessions.map((s) => s.studentId)), [sessions])
  const selected = students.find((s) => s.id === selectedId) ?? null
  const reading = validateScore(scores.reading)
  const memorization = validateScore(scores.memorization)
  const materi = resolveMaterial(material)
  const catatan = checkTajwidNotes(tajwid)
  const alreadyRecorded = selected ? doneIds.has(selected.id) : false
  const nextStudent = selected ? findNextStudent(students, selected.id, doneIds) : null
  const closeToast = useCallback(() => setToast(null), [])

  function resetForm() {
    setScores(EMPTY_SCORES)
    setTajwid(EMPTY_TAJWID_NOTES)
    setServerErrors({})
    setShowErrors(false)
    // Jenis materi, surah & jilid tetap; hanya rentang ayat/halaman yang dikosongkan.
    setMaterial((m) => ({ ...m, ayatFrom: '', ayatTo: '', jilidPage: '', mushafFrom: '', mushafTo: '' }))
  }

  function handleSelect(id: string) {
    if (id !== selectedId) resetForm()
    setSaveError(null)
    setSelectedId(id)
  }

  async function handleSave() {
    if (!selected || saving) return
    if (!reading.ok || !memorization.ok || !materi.ok || !catatan.ok) {
      // Isian tidak dihapus: guru cukup memperbaiki kolom yang ditandai.
      setShowErrors(true)
      focusFirstError()
      return
    }
    const student = selected
    const snapshot = { scores, material, tajwid }
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await createSession({
        studentId: student.id,
        sessionDate: date,
        materialType: materi.type,
        materialDetail: materi.detail,
        readingScore: reading.value,
        memorizationScore: memorization.value,
        attendance: 'hadir',
        // Catatan Bacaan & Tajwid ikut dalam satu kali simpan (opsional, null bila kosong).
        ...catatan.value,
      })
      const nextSessions = [...sessions, saved]
      const done = new Set(nextSessions.map((s) => s.studentId))
      const next = findNextStudent(students, student.id, done)
      setSessions(nextSessions)
      setSelectedId(next?.id ?? null)
      resetForm()
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

      setToast({
        id: Date.now(),
        title: `Setoran ${student.name} tersimpan`,
        detail: [
          `Bacaan ${saved.readingScore}`,
          `Hafalan ${saved.memorizationScore}`,
          saved.tajwidScore !== null && `Tajwid ${saved.tajwidScore}`,
          saved.materialDetail,
        ]
          .filter(Boolean)
          .join(' · '),
        onUndo: async () => {
          setToast(null)
          try {
            await deleteSession(saved.id)
            setSessions((prev) => prev.filter((s) => s.id !== saved.id))
            setSelectedId(student.id)
            setScores(snapshot.scores)
            setMaterial(snapshot.material)
            setTajwid(snapshot.tajwid)
            setShowErrors(false)
          } catch {
            setSaveError('Gagal mengurungkan. Coba lagi.')
          }
        },
      })
    } catch (err) {
      // Semua isian tetap di form; hanya pesan error yang ditampilkan.
      if (err instanceof SessionApiError && Object.keys(err.fields).length > 0) {
        setServerErrors(err.fields)
        setShowErrors(true)
        setSaveError('Setoran belum tersimpan. Periksa kembali kolom yang ditandai.')
        focusFirstError()
      } else if (err instanceof SessionApiError && err.status === 401) {
        setSaveError('Sesi berakhir. Silakan masuk lagi; isian belum tersimpan.')
      } else if (err instanceof SessionApiError) {
        setSaveError(err.message)
      } else {
        setSaveError('Gagal menyimpan setoran. Periksa koneksi lalu coba lagi.')
      }
    } finally {
      setSaving(false)
    }
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    })
  }

  return (
    <div className="min-h-screen bg-emerald-50/50 text-slate-800">
      <header className="border-b border-emerald-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 md:py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Ngaji Progress
            </p>
            <h1 className="text-lg font-bold md:text-xl">Catat Setoran Harian</h1>
          </div>
          <div className="shrink-0 text-right text-xs text-slate-500 md:text-sm">
            <p>{formatDate(date)}</p>
            <p className="font-medium text-emerald-700">
              {doneIds.size}/{students.length} murid tercatat
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-4 px-4 pb-28 pt-4 md:grid-cols-[280px_minmax(0,1fr)] md:pb-8 md:pt-6">
        <StudentPicker
          students={students}
          selectedId={selectedId}
          doneIds={doneIds}
          onSelect={handleSelect}
        />

        <section
          ref={formRef}
          className="min-w-0 scroll-mt-4 rounded-2xl border border-emerald-100 bg-white p-4 md:p-6"
        >
          {selected ? (
            <div className="space-y-6">
              <div>
                <p className="text-xs text-slate-500">Murid</p>
                <p className="text-lg font-semibold">{selected.name}</p>
                <p className="text-sm text-slate-500">
                  {selected.level} · Target: {selected.target}
                </p>
                {alreadyRecorded && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Murid ini sudah tercatat hari ini. Menyimpan lagi akan menambah catatan baru.
                  </p>
                )}
              </div>

              <ScoreForm
                key={selected.id}
                values={scores}
                onChange={setScores}
                showErrors={showErrors}
              />

              <MaterialPicker value={material} onChange={setMaterial} showErrors={showErrors} />

              <TajwidNotesForm
                key={`catatan-${selected.id}`}
                values={tajwid}
                onChange={setTajwid}
                showErrors={showErrors}
                serverErrors={serverErrors}
                onFieldEdit={(field) =>
                  setServerErrors((prev) => {
                    const next = { ...prev }
                    delete next[field]
                    return next
                  })
                }
              />

              {/* Simpan & Lanjut */}
              <div className="fixed inset-x-0 bottom-0 z-10 space-y-2 border-t border-emerald-100 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
                {saveError && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {saveError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:bg-emerald-400"
                >
                  {saving ? 'Menyimpan…' : saveError ? 'Coba Simpan Lagi' : 'Simpan & Lanjut →'}
                </button>
                <p className="text-center text-xs text-slate-500">
                  {nextStudent
                    ? `Berikutnya: ${nextStudent.name}`
                    : 'Ini murid terakhir yang belum tercatat hari ini'}
                </p>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-3xl">🎉</p>
              <p className="mt-2 font-semibold">Semua murid sudah tercatat hari ini</p>
              <p className="text-sm text-slate-500">Pilih murid di kiri bila ingin menambah catatan.</p>
            </div>
          )}
        </section>
      </main>

      <SaveToast key={toast?.id} toast={toast} onClose={closeToast} />
    </div>
  )
}

/** Murid aktif berikutnya (setelah `currentId`, memutar ke awal) yang belum tercatat hari ini. */
function findNextStudent(students: Student[], currentId: string, doneIds: Set<string>) {
  const idx = students.findIndex((s) => s.id === currentId)
  const ordered = [...students.slice(idx + 1), ...students.slice(0, idx)]
  return ordered.find((s) => !doneIds.has(s.id)) ?? null
}

