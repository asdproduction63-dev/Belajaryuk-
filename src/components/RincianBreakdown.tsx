// Tampilan Breakdown aspek satu setoran (panel detail sesi & halaman /murid/:id/sesi/:sesiId).
// Aspek yang nilai dan catatannya sama-sama kosong ditampilkan "belum diisi".
import { ASPECTS } from '#/lib/breakdown'
import type { AspectDef } from '#/lib/breakdown'
import { scoreLabel } from '#/lib/score'
import type { Session } from '#/lib/setoran'

export function RincianBreakdown({ session: s }: { session: Session }) {
  return (
    <dl className="divide-y divide-garis">
      {ASPECTS.map((a) => (
        <Aspek key={a.key} aspect={a} session={s} />
      ))}
    </dl>
  )
}

function Aspek({ aspect: a, session: s }: { aspect: AspectDef; session: Session }) {
  const score = a.score === 'own' ? s[a.scoreField] : a.score === 'tajwid' ? s.tajwidScore : null
  const notes = s[a.notesField]
  const materi = a.key === 'murojaah' ? s.murojaahMaterialDetail : null
  if (a.score === 'none') {
    return (
      <div className="py-2.5 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="font-medium">{a.label}</dt>
          {!notes && <dd className="shrink-0 italic text-redup">belum diisi</dd>}
        </div>
        {notes && <dd className="mt-1 whitespace-pre-line break-words text-redup">{notes}</dd>}
      </div>
    )
  }
  const rincianTajwid =
    a.key === 'tajwid' && (s.tajwidMakhraj !== null || s.tajwidHukum !== null)
      ? [s.tajwidMakhraj !== null && `makhraj ${s.tajwidMakhraj}`, s.tajwidHukum !== null && `hukum ${s.tajwidHukum}`]
          .filter(Boolean)
          .join(' · ')
      : null

  return (
    <div className="py-2.5 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="font-medium">{a.label}</dt>
        <dd className="shrink-0 text-right">
          {score === null ? (
            <span className="italic text-redup">{notes || materi ? 'tanpa nilai' : 'belum diisi'}</span>
          ) : (
            <>
              <span className="font-semibold tabular-nums">{score}</span>
              <span className="ml-2 text-xs text-redup">{scoreLabel(score).text}</span>
            </>
          )}
        </dd>
      </div>
      {materi && <dd className="break-words">{materi}</dd>}
      {rincianTajwid && <dd className="text-xs text-redup">{rincianTajwid}</dd>}
      {notes && <dd className="mt-1 whitespace-pre-line break-words text-redup">{notes}</dd>}
    </div>
  )
}
