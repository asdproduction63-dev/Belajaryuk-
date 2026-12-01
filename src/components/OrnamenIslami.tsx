// Hiasan bertema islami untuk halaman masuk: pola bintang segi delapan (khatam) yang bergeser
// pelan, bulan sabit, dan bintang kecil
// berkelip (bentuknya mengikuti bintang pada logo Belajar Yuk!!). Murni dekorasi: aria-hidden,
// tidak bisa diklik, hanya garis/isi dari palet guru, dan diam bila "kurangi gerak" aktif.

/** Bintang empat sudut melengkung seperti pada logo. */
const KILAU = 'M0,-10 C1.2,-2.4 2.4,-1.2 10,0 C2.4,1.2 1.2,2.4 0,10 C-1.2,2.4 -2.4,1.2 -10,0 C-2.4,-1.2 -1.2,-2.4 0,-10 Z'

const BINTANG_KECIL = [
  { x: '8%', y: '14%', s: 1.1, warna: 'var(--color-emas-terang)', jeda: '0s' },
  { x: '88%', y: '10%', s: 0.8, warna: 'var(--color-biru-muda)', jeda: '1.2s' },
  { x: '92%', y: '58%', s: 1, warna: 'var(--color-emas-terang)', jeda: '2.1s' },
  { x: '6%', y: '72%', s: 0.7, warna: 'var(--color-biru-muda)', jeda: '0.6s' },
  { x: '18%', y: '40%', s: 0.55, warna: 'var(--color-emas-terang)', jeda: '1.7s' },
  { x: '78%', y: '86%', s: 0.65, warna: 'var(--color-emas-terang)', jeda: '2.8s' },
  { x: '70%', y: '28%', s: 0.5, warna: 'var(--color-biru-muda)', jeda: '3.3s' },
]

export function OrnamenIslami() {
  return (
    <div aria-hidden="true" className="ornamen-islami pointer-events-none absolute inset-0 overflow-hidden">
      {/* Pola khatam: dua persegi bersilang membentuk bintang segi delapan, berulang & bergeser pelan */}
      <svg className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="pola-khatam" width="88" height="88" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="var(--color-emas)" strokeWidth="1" strokeOpacity="0.16">
              <rect x="27" y="27" width="34" height="34" />
              <rect x="27" y="27" width="34" height="34" transform="rotate(45 44 44)" />
              <circle cx="44" cy="44" r="7" />
              <path d="M0 44 H20 M68 44 H88 M44 0 V20 M44 68 V88" />
              <path d="M0 0 L14 14 M88 0 L74 14 M0 88 L14 74 M88 88 L74 74" />
            </g>
          </pattern>
        </defs>
        <rect className="ornamen-geser" x="-88" y="-88" width="200%" height="200%" fill="url(#pola-khatam)" />
      </svg>

      {/* Bulan sabit di pojok kanan atas */}
      <svg className="ornamen-sabit absolute bottom-[5%] left-[6%] h-14 w-14 sm:bottom-auto sm:left-auto sm:right-[6%] sm:top-[5%] sm:h-20 sm:w-20" viewBox="-40 -40 80 80">
        <defs>
          <mask id="topeng-sabit">
            <rect x="-40" y="-40" width="80" height="80" fill="#fff" />
            <circle cx="11" cy="-7" r="24" fill="#000" />
          </mask>
        </defs>
        <circle r="27" fill="var(--color-emas)" fillOpacity="0.85" mask="url(#topeng-sabit)" />
        <circle r="27" fill="none" stroke="var(--color-emas-terang)" strokeWidth="1.5" mask="url(#topeng-sabit)" />
        <path d={KILAU} transform="translate(22 14) scale(0.55)" fill="var(--color-emas-terang)" />
      </svg>

      {/* Bintang kecil berkelip */}
      {BINTANG_KECIL.map((b, i) => (
        <svg
          key={i}
          className="ornamen-kelip absolute h-5 w-5"
          style={{ left: b.x, top: b.y, animationDelay: b.jeda, scale: String(b.s) }}
          viewBox="-11 -11 22 22"
        >
          <path d={KILAU} fill={b.warna} />
        </svg>
      ))}
    </div>
  )
}
