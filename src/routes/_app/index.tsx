import { createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { KerangkaHalaman } from '#/components/KerangkaHalaman'
import { Ikon } from '#/components/Ikon'
import { MemuatTertunda } from '#/components/TandaMemuat'
import { PageHeader } from '#/components/PageHeader'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SessionApiError, createSession, deleteSession, loadSetoranHarian, todayISO } from '#/lib/setoran'
import type { SessionFieldErrors } from '#/lib/setoran'
import { CatatanSetoranForm, EMPTY_CATATAN, checkCatatan } from '#/components/CatatanSetoranForm'
import type { CatatanValues } from '#/components/CatatanSetoranForm'
import {
  BreakdownForm,
  EMPTY_BREAKDOWN,
  checkBreakdown,
  isArabicOnlySelection,
  selectedAspects,
} from '#/components/BreakdownForm'
import { ASPECTS } from '#/lib/breakdown'
import type { AspectKey } from '#/lib/breakdown'
import type { BreakdownValues } from '#/components/BreakdownForm'
import { StudentPicker } from '#/components/StudentPicker'
import { ScoreForm } from '#/components/ScoreForm'
import type { ScoreValues } from '#/components/ScoreForm'
import { validateScore } from '#/lib/score'
import { MaterialPicker, sudahDiisi } from '#/components/MaterialPicker'
import { DEFAULT_MATERIAL, resolveMaterial } from '#/lib/materi'
import type { MaterialValue } from '#/lib/materi'
import { SaveToast } from '#/components/SaveToast'
import type { SaveToastData } from '#/components/SaveToast'
import { seo } from '#/lib/seo'
import type { Session, Student } from '#/lib/setoran'

// ?tanggal=YYYY-MM-DD → tanggal pertemuan yang dicatat (bawaan: hari ini). Satu tanggal = satu
// pertemuan (lihat #/server/meetings). Tanggal sebelum maupun sesudah hari ini boleh dipilih
// (mis. mencatat pertemuan yang sudah dijadwalkan).
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const Route = createFileRoute('/_app/')({
  validateSearch: (s: Record<string, unknown>): { tanggal?: string } =>
    typeof s.tanggal === 'string' && ISO_DATE.test(s.tanggal) ? { tanggal: s.tanggal } : {},
  loaderDeps: ({ search }) => ({ tanggal: search.tanggal }),
  head: () => ({ meta: seo({ judul: 'Catat Setoran' }) }),
  // Data dari Neon, tersaring guru yang login (lihat loadSetoranHarian → requireSession).
  loader: async ({ deps }) => {
    const today = todayISO()
    const date = deps.tanggal ?? today
    const { students, sessions } = await loadSetoranHarian({ data: date })
    return { date, today, students, sessions }
  },
  pendingComponent: () => <KerangkaHalaman judul="Catat Setoran" varian="setoran" />,
  // Form dibuat ulang saat tanggal diganti, agar daftar "sudah tercatat" mengikuti tanggal baru.
  component: function CatatSetoranRoute() {
    const { date } = Route.useLoaderData()
    return <CatatSetoranPage key={date} />
  },
})

/** Kosongkan rentang ayat/halaman; jenis materi, surah & jilid tetap. */
const kosongkanRentang = (m: MaterialValue): MaterialValue => ({
  ...m,
  ayatFrom: '',
  ayatTo: '',
  jilidPage: '',
  mushafFrom: '',
  mushafTo: '',
})

const EMPTY_SCORES: ScoreValues = { reading: '', memorization: '' }

// Draf isian disimpan di sessionStorage per tanggal, supaya isian tidak hilang saat guru pindah ke
// halaman lain (mis. membuka Al-Qur'an) lalu kembali ke Catat Setoran.
const draftKey = (date: string) => `ngaji:draf-setoran:${date}`
type Draft = {
  selectedId: string | null
  scores: ScoreValues
  material: MaterialValue
  murojaahMaterial?: MaterialValue // tidak ada di draf lama
  breakdown: BreakdownValues
  picked: AspectKey[]
  notes: CatatanValues
}

function readDraft(date: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(date))
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** Pilih tanggal pertemuan (kalender bawaan peramban), sebelum maupun sesudah hari ini. */
function PilihTanggal({ date, today }: { date: string; today: string }) {
  const navigate = useNavigate({ from: '/' })
  const loading = useRouterState({ select: (s) => s.isLoading })
  const hariIni = date === today
  return (
    <div className="text-left md:text-right">
      <label htmlFor="tanggal-pertemuan" className="block text-sm font-medium text-redup">
        Tanggal pertemuan
      </label>
      <div className="mt-1 flex items-center gap-2 md:justify-end">
        <input
          id="tanggal-pertemuan"
          type="date"
          value={date}
          required
          onChange={(e) => {
            const v = e.target.value
            if (!ISO_DATE.test(v)) return
            navigate({ search: v === today ? {} : { tanggal: v }, resetScroll: false })
          }}
          className="h-11 rounded-lg border border-garis-kuat bg-kartu px-3 text-base focus:border-aksen md:h-10"
        />
        {!hariIni && (
          <button
            type="button"
            onClick={() => navigate({ search: {}, resetScroll: false })}
            className="h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-teks ring-1 ring-garis-kuat hover:bg-permukaan md:h-10"
          >
            Hari ini
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-redup" aria-live="polite">
        {loading ? 'Memuat…' : `${formatDate(date)}${hariIni ? ' (hari ini)' : ''}`}
      </p>
    </div>
  )
}

function CatatSetoranPage() {
  const { date, today, students, sessions: initialSessions } = Route.useLoaderData()
  const hariIni = date === today
  const [sessions, setSessions] = useState<Session[]>(initialSessions)
  const [selectedId, setSelectedId] = useState<string | null>(students[0]?.id ?? null)
  const [scores, setScores] = useState<ScoreValues>(EMPTY_SCORES)
  const [showErrors, setShowErrors] = useState(false)
  const [material, setMaterial] = useState<MaterialValue>(DEFAULT_MATERIAL)
  const [murojaahMaterial, setMurojaahMaterial] = useState<MaterialValue>(DEFAULT_MATERIAL)
  const [breakdown, setBreakdown] = useState<BreakdownValues>(EMPTY_BREAKDOWN)
  const [picked, setPicked] = useState<Set<AspectKey>>(() => new Set())
  const [notes, setNotes] = useState<CatatanValues>(EMPTY_CATATAN)
  const [serverErrors, setServerErrors] = useState<SessionFieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [toast, setToast] = useState<SaveToastData | null>(null)
  const formRef = useRef<HTMLElement>(null)
  const [draftReady, setDraftReady] = useState(false)

  // Pulihkan draf sekali setelah hydrate (sessionStorage hanya ada di browser).
  useEffect(() => {
    const d = readDraft(date)
    if (d) {
      if (d.selectedId && students.some((s) => s.id === d.selectedId)) setSelectedId(d.selectedId)
      setScores({ ...EMPTY_SCORES, ...d.scores })
      setMaterial({ ...DEFAULT_MATERIAL, ...d.material })
      setMurojaahMaterial({ ...DEFAULT_MATERIAL, ...d.murojaahMaterial })
      setBreakdown({ ...EMPTY_BREAKDOWN, ...d.breakdown })
      setPicked(new Set((d.picked ?? []).filter((k) => ASPECTS.some((a) => a.key === k))))
      setNotes({ ...EMPTY_CATATAN, ...d.notes })
    }
    setDraftReady(true)
  }, [])

  useEffect(() => {
    if (!draftReady) return
    const d: Draft = { selectedId, scores, material, murojaahMaterial, breakdown, picked: [...picked], notes }
    try {
      sessionStorage.setItem(draftKey(date), JSON.stringify(d))
    } catch {
      // Penyimpanan penuh/diblokir: form tetap jalan, hanya draf yang tidak tersimpan.
    }
  }, [draftReady, date, selectedId, scores, material, murojaahMaterial, breakdown, picked, notes])

  const doneIds = useMemo(() => new Set(sessions.map((s) => s.studentId)), [sessions])
  const selected = students.find((s) => s.id === selectedId) ?? null
  const reading = validateScore(scores.reading)
  const memorization = validateScore(scores.memorization)
  const materi = resolveMaterial(material)
  const selectedAspek = selectedAspects(breakdown, picked)
  // Materi & nilai harian hanya diisi (dan dikirim) bila aspek Ziyadah dipilih.
  const ziyadah = selectedAspek.has('ziyadah')
  // Materi Murojaah opsional: null bila aspeknya tidak dipilih atau rentangnya belum diketik.
  const materiMurojaah =
    selectedAspek.has('murojaah') && sudahDiisi(murojaahMaterial) ? resolveMaterial(murojaahMaterial) : null
  // Pertemuan khusus Bahasa Arab: catatan kesalahan bacaan disembunyikan dan tidak dikirim.
  const bahasaArab = isArabicOnlySelection(selectedAspek)
  const aspek = checkBreakdown(breakdown, selectedAspek)
  const catatan = checkCatatan(notes)
  const alreadyRecorded = selected ? doneIds.has(selected.id) : false
  const nextStudent = selected ? findNextStudent(students, selected.id, doneIds) : null
  const closeToast = useCallback(() => setToast(null), [])

  function resetForm() {
    setScores(EMPTY_SCORES)
    setBreakdown(EMPTY_BREAKDOWN)
    setPicked(new Set())
    setNotes(EMPTY_CATATAN)
    setServerErrors({})
    setShowErrors(false)
    // Jenis materi, surah & jilid tetap; hanya rentang ayat/halaman yang dikosongkan.
    setMaterial(kosongkanRentang)
    setMurojaahMaterial(kosongkanRentang)
  }

  function handleSelect(id: string) {
    if (id !== selectedId) resetForm()
    setSaveError(null)
    setSelectedId(id)
  }

  async function handleSave() {
    if (!selected || saving) return
    const quranOk = !ziyadah || (reading.ok && memorization.ok && materi.ok)
    const murojaahError = materiMurojaah && !materiMurojaah.ok ? materiMurojaah.error : null
    if (!quranOk || !aspek.ok || !catatan.ok || murojaahError) {
      // Isian tidak dihapus: guru cukup memperbaiki kolom yang ditandai.
      setShowErrors(true)
      setSaveError(murojaahError && `Materi Murojaah: ${murojaahError}`)
      focusFirstError()
      return
    }
    const student = selected
    const snapshot = { scores, material, murojaahMaterial, breakdown, picked, notes }
    const aspekLabels = ASPECTS.filter((a) => selectedAspek.has(a.key)).map((a) => a.label)
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await createSession({
        studentId: student.id,
        sessionDate: date,
        materialType: ziyadah && materi.ok ? materi.type : null,
        materialDetail: ziyadah && materi.ok ? materi.detail : null,
        murojaahMaterialType: materiMurojaah?.ok ? materiMurojaah.type : null,
        murojaahMaterialDetail: materiMurojaah?.ok ? materiMurojaah.detail : null,
        readingScore: ziyadah && reading.ok ? reading.value : null,
        memorizationScore: ziyadah && memorization.ok ? memorization.value : null,
        attendance: 'hadir',
        // Breakdown aspek & catatan ikut dalam satu kali simpan (opsional, null bila kosong).
        ...aspek.value,
        // Nilai Ziyadah (hafalan baru) = Nilai Hafalan yang diisi di dalam aspek Ziyadah.
        ziyadahScore: ziyadah && memorization.ok ? memorization.value : null,
        ...catatan.value,
        readingNotes: bahasaArab ? null : catatan.value.readingNotes,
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
          saved.readingScore === null && aspekLabels.join(', '),
          saved.readingScore !== null && `Bacaan ${saved.readingScore}`,
          saved.memorizationScore !== null && `Hafalan ${saved.memorizationScore}`,
          saved.tajwidScore !== null && `Tajwid ${saved.tajwidScore}`,
          saved.materialDetail,
          saved.murojaahMaterialDetail && `Murojaah ${saved.murojaahMaterialDetail}`,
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
            setMurojaahMaterial(snapshot.murojaahMaterial)
            setBreakdown(snapshot.breakdown)
            setPicked(snapshot.picked)
            setNotes(snapshot.notes)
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

  function clearServerError(field: keyof SessionFieldErrors) {
    setServerErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    })
  }

  return (
    <div className="min-h-screen bg-latar text-teks">
      <PageHeader
        title="Catat Setoran"
        actions={
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <PilihTanggal date={date} today={today} />
            <p className="pb-5 text-sm font-medium text-teks">
              <span className="angka text-lg">
                {doneIds.size}/{students.length}
              </span>{' '}
              murid tercatat
            </p>
          </div>
        }
      />

      <main className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-4 px-4 pb-28 pt-4 md:grid-cols-[280px_minmax(0,1fr)] md:pb-8 md:pt-6">
        <StudentPicker
          students={students}
          selectedId={selectedId}
          doneIds={doneIds}
          onSelect={handleSelect}
        />

        <section
          ref={formRef}
          className="min-w-0 scroll-mt-4 rounded-lg border border-garis bg-kartu p-4 md:p-6"
        >
          {selected ? (
            <div className="space-y-6">
              <div>
                <p className="text-sm text-redup">Setoran untuk</p>
                <p className="font-serif text-2xl leading-tight font-semibold md:text-3xl">{selected.name}</p>
                <p className="mt-1 text-sm text-redup">
                  {selected.level} · Target: {selected.target}
                </p>
                {alreadyRecorded && (
                  <p className="pesan mt-3 bg-sorot">
                    <Ikon nama="peringatan" className="mt-px h-4 w-4" />
                    <span>
                      Murid ini sudah tercatat {hariIni ? 'hari ini' : 'pada tanggal ini'}. Menyimpan lagi akan menambah
                      setoran di pertemuan yang sama, dan nilainya dirata-rata di rekap.
                    </span>
                  </p>
                )}
              </div>

              <BreakdownForm
                key={`breakdown-${selected.id}`}
                values={breakdown}
                onChange={setBreakdown}
                picked={picked}
                onPickedChange={setPicked}
                showErrors={showErrors}
                serverErrors={serverErrors}
                onFieldEdit={clearServerError}
                // Disembunyikan (bukan dikosongkan) saat Ziyadah dibatalkan, agar isian kembali bila
                // Ziyadah dipilih lagi; nilainya tidak dikirim selama Ziyadah tidak dipilih.
                ziyadahContent={
                  <>
                    <MaterialPicker value={material} onChange={setMaterial} showErrors={showErrors} />
                    <ScoreForm key={selected.id} values={scores} onChange={setScores} showErrors={showErrors} />
                  </>
                }
                murojaahContent={
                  <MaterialPicker
                    judul="Materi Murojaah (opsional)"
                    value={murojaahMaterial}
                    onChange={setMurojaahMaterial}
                    showErrors={false}
                  />
                }
              />

              <CatatanSetoranForm
                key={`catatan-${selected.id}`}
                bahasaArab={bahasaArab}
                values={notes}
                onChange={setNotes}
                showErrors={showErrors}
                serverErrors={serverErrors}
                onFieldEdit={clearServerError}
              />

              {/* Simpan & Lanjut */}
              <div className="fixed inset-x-0 bottom-[var(--tinggi-bilah-bawah)] z-20 space-y-2 border-t border-garis bg-kartu px-4 pb-3 pt-3 md:static md:z-auto md:border-0 md:bg-transparent md:p-0">
                {saveError && (
                  <p role="alert" className="rounded-lg bg-waspada px-3 py-2 text-sm text-teks">
                    {saveError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  aria-busy={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-aksen py-3 font-semibold text-aksen-teks transition hover:bg-aksen-hover disabled:cursor-wait"
                >
                  <MemuatTertunda aktif={saving} />
                  {saving ? 'Menyimpan…' : saveError ? 'Coba Simpan Lagi' : 'Simpan & Lanjut'}
                  {!saving && !saveError && <Ikon nama="panahKanan" className="h-5 w-5" />}
                </button>
                <p className="text-center text-xs text-redup">
                  {nextStudent
                    ? `Berikutnya: ${nextStudent.name}`
                    : `Ini murid terakhir yang belum tercatat ${hariIni ? 'hari ini' : 'pada tanggal ini'}`}
                </p>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center">
              <Ikon nama="selesai" className="h-10 w-10 text-emas" />
              <p className="mt-3 font-serif text-xl font-semibold">Semua murid sudah tercatat {hariIni ? 'hari ini' : 'pada tanggal ini'}</p>
              <p className="text-sm text-redup">Pilih murid di kiri bila ingin menambah catatan.</p>
            </div>
          )}
        </section>
      </main>

      <SaveToast key={toast?.id} toast={toast} onClose={closeToast} />
    </div>
  )
}

/** Murid aktif berikutnya (setelah `currentId`, memutar ke awal) yang belum tercatat pada tanggal ini. */
function findNextStudent(students: Student[], currentId: string, doneIds: Set<string>) {
  const idx = students.findIndex((s) => s.id === currentId)
  const ordered = [...students.slice(idx + 1), ...students.slice(0, idx)]
  return ordered.find((s) => !doneIds.has(s.id)) ?? null
}

