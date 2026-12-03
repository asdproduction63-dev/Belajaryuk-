// Pola khatam (bintang segi delapan dari dua persegi bersilang) untuk panel navy halaman masuk.
// Diam, tipis, hanya garis emas dari palet guru; murni hiasan (aria-hidden, tidak bisa diklik).
// Alasan: pola geometri islami adalah ciri buku & mushaf yang dikenal guru ngaji, jadi panel
// terasa milik Belajar Yuk!!, bukan latar dasbor umum.

export function OrnamenIslami({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={`pointer-events-none ${className}`}>
      <defs>
        <pattern id="pola-khatam" width="88" height="88" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="var(--color-emas)" strokeWidth="1" strokeOpacity="0.32">
            <rect x="27" y="27" width="34" height="34" />
            <rect x="27" y="27" width="34" height="34" transform="rotate(45 44 44)" />
            <circle cx="44" cy="44" r="7" />
            <path d="M0 44 H20 M68 44 H88 M44 0 V20 M44 68 V88" />
            <path d="M0 0 L14 14 M88 0 L74 14 M0 88 L14 74 M88 88 L74 74" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pola-khatam)" />
    </svg>
  )
}
