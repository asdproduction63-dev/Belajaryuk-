// Label status progres — warna sama di semua halaman:
// hijau = maju, abu-abu = stabil, merah = perlu perhatian, abu-abu muda = belum ada data.
// Simbol (▲ ● ▼ –) ikut ditampilkan supaya status tidak hanya dibedakan lewat warna.
import { STATUS_LABEL } from '#/lib/progres'
import type { ProgressStatus } from '#/lib/progres'

const STYLE: Record<ProgressStatus, { className: string; icon: string }> = {
  maju: { className: 'bg-emerald-100 text-emerald-800 ring-emerald-200', icon: '▲' },
  stabil: { className: 'bg-slate-200 text-slate-700 ring-slate-300', icon: '●' },
  perlu_perhatian: { className: 'bg-rose-100 text-rose-800 ring-rose-200', icon: '▼' },
  belum_ada_data: { className: 'bg-slate-50 text-slate-400 ring-slate-200', icon: '–' },
}

export function StatusBadge({ status, className = '' }: { status: ProgressStatus; className?: string }) {
  const s = STYLE[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.className} ${className}`}
    >
      <span aria-hidden="true" className="text-[10px]">
        {s.icon}
      </span>
      {STATUS_LABEL[status]}
    </span>
  )
}
