// Logo resmi Belajar Yuk!! milik guru (berkas asli di folder "BELAJAR YUK", versi kecil di
// public/brand). Proporsi selalu dijaga: hanya tinggi yang diatur, lebar mengikuti (w-auto),
// tanpa dipotong atau diregangkan. Versi latar terang/gelap dipilih otomatis mengikuti tema
// (kelas .logo-terang / .logo-gelap di styles.css).

const BERKAS = {
  tagline: {
    terang: { src: '/brand/logo-latar-terang.png', w: 960, h: 311 },
    gelap: { src: '/brand/logo-latar-gelap.png', w: 960, h: 311 },
  },
  ringkas: {
    terang: { src: '/brand/logo-latar-terang-tanpa-tagline.png', w: 720, h: 201 },
    gelap: { src: '/brand/logo-latar-gelap-tanpa-tagline.png', w: 720, h: 198 },
  },
} as const

const ALT = 'Belajar Yuk!!'

export function Logo({
  varian = 'tagline',
  latar = 'tema',
  className = 'h-12',
}: {
  /** 'tagline' = dengan "Platform Belajar Online"; 'ringkas' = tanpa tagline. */
  varian?: keyof typeof BERKAS
  /** 'tema' = ikut tema aplikasi; 'gelap' = selalu versi untuk latar gelap (mis. bilah navy). */
  latar?: 'tema' | 'gelap'
  /** Atur TINGGI saja (mis. h-8); lebar mengikuti proporsi. */
  className?: string
}) {
  const b = BERKAS[varian]
  const kelas = `${className} w-auto max-w-full object-contain`
  if (latar === 'gelap') {
    return <img src={b.gelap.src} width={b.gelap.w} height={b.gelap.h} alt={ALT} className={kelas} />
  }
  return (
    <>
      <img src={b.terang.src} width={b.terang.w} height={b.terang.h} alt={ALT} className={`logo-terang ${kelas}`} />
      <img src={b.gelap.src} width={b.gelap.w} height={b.gelap.h} alt="" aria-hidden="true" className={`logo-gelap ${kelas}`} />
    </>
  )
}
