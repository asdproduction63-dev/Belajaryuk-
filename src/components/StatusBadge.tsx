// Label status progres — warna sama di semua halaman:
// hijau = maju, abu-abu = stabil, merah = perlu perhatian, abu-abu muda = belum ada data.
// Ikon (naik ● turun –) ikut ditampilkan supaya status tidak hanya dibedakan lewat warna.
import type { NamaIkon } from '#/components/Ikon'
import { Ikon } from '#/components/Ikon'
import { STATUS_LABEL } from '#/lib/progres'
import type { ProgressStatus } from '#/lib/progres'

const STYLE: Record<ProgressStatus, { className: string; icon: NamaIkon }> = {
  maju: { className: 'bg-info text-teks ring-garis', icon: 'naik' },
  stabil: { className: 'bg-garis text-teks ring-garis-kuat', icon: 'stabil' },
  perlu_perhatian: { className: 'bg-waspada text-teks ring-emas-terang', icon: 'turun' },
  belum_ada_data: { className: 'bg-permukaan text-redup ring-garis', icon: 'tetap' },
}

export function StatusBadge({ status, className = '' }: { status: ProgressStatus; className?: string }) {
  const s = STYLE[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.className} ${className}`}
    >
      <Ikon nama={s.icon} className="h-3.5 w-3.5" />
      {STATUS_LABEL[status]}
    </span>
  )
}
