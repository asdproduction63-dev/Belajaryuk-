// Kolom kata sandi baru + ulangi, dengan bilah progres yang terisi saat diketik. Dipakai halaman
// daftar, lupa kata sandi (WhatsApp), dan atur ulang kata sandi.
import type { ClipboardEvent, DragEvent } from 'react'
import { Field } from '#/components/FormField'
import { Ikon } from '#/components/Ikon'
import { SYARAT_SANDI } from '#/lib/aturan-sandi'

function Bilah({ bagian }: { bagian: number }) {
  return (
    <div className="progres-sandi" aria-hidden="true">
      <div className="progres-sandi-isi" style={{ transform: `scaleX(${bagian})` }} />
    </div>
  )
}

function ProgresSyaratSandi({ id, sandi }: { id: string; sandi: string }) {
  const terpenuhi = SYARAT_SANDI.filter((s) => s.cek(sandi)).length
  const total = SYARAT_SANDI.length
  return (
    <div className="mt-2">
      <Bilah bagian={terpenuhi / total} />
      <ul id={id} className="mt-2 space-y-1 text-xs">
        {SYARAT_SANDI.map((s) => {
          const ok = s.cek(sandi)
          return (
            <li key={s.id} className={`flex items-center gap-1.5 ${ok ? 'font-medium text-teks' : 'text-redup'}`}>
              <span className="syarat-kotak" data-terpenuhi={ok}>
                {ok && <Ikon nama="centang" className="syarat-centang h-3 w-3" />}
              </span>
              {s.label}
              <span className="sr-only">{ok ? ' (terpenuhi)' : ' (belum terpenuhi)'}</span>
            </li>
          )
        })}
      </ul>
      <p role="status" className="sr-only">
        {sandi === '' ? '' : `${terpenuhi} dari ${total} syarat kata sandi terpenuhi.`}
      </p>
    </div>
  )
}

function ProgresUlangSandi({ id, sandi, ulang }: { id: string; sandi: string; ulang: string }) {
  const cocok = sandi !== '' && ulang === sandi
  const sejalan = sandi.startsWith(ulang)
  // Bilah berhenti di huruf pertama yang berbeda.
  let sama = 0
  while (sama < ulang.length && ulang[sama] === sandi[sama]) sama++

  let pesan = 'Harus diketik sendiri, tidak bisa ditempel.'
  if (ulang !== '') {
    if (sandi === '') pesan = 'Isi kolom kata sandi di atas dulu.'
    else if (cocok) pesan = 'Kedua kata sandi sama.'
    else if (sejalan) pesan = 'Lanjutkan mengetik…'
    else pesan = 'Ada yang berbeda dengan kata sandi di atas.'
  }

  return (
    <div className="mt-2">
      <Bilah bagian={sandi === '' ? 0 : sama / sandi.length} />
      <p
        id={id}
        role="status"
        className={`mt-2 flex items-center gap-1.5 text-xs ${cocok ? 'font-medium text-teks' : 'text-redup'}`}
      >
        {cocok && (
          <span className="syarat-kotak" data-terpenuhi="true">
            <Ikon nama="centang" className="syarat-centang h-3 w-3" />
          </span>
        )}
        {pesan}
      </p>
    </div>
  )
}

interface ErrorSandi {
  password?: string
  ulang?: string
}

const tolak = (e: ClipboardEvent | DragEvent) => e.preventDefault()

export function KolomSandiBaru({
  label,
  hint,
  sandi,
  ulang,
  errors,
  onSandi,
  onUlang,
  onErrors,
}: {
  label: string
  hint?: string
  sandi: string
  ulang: string
  errors: ErrorSandi
  onSandi: (v: string) => void
  onUlang: (v: string) => void
  /** Perubahan pesan error; digabungkan ke error kolom lain oleh pemanggil. */
  onErrors: (e: ErrorSandi) => void
}) {
  // Kolom ulangi harus diketik sendiri supaya salah ketik di kolom pertama ketahuan.
  function tolakTempel(e: ClipboardEvent | DragEvent) {
    e.preventDefault()
    onErrors({ ulang: 'Kata sandi tidak bisa ditempel di sini. Ketik ulang.' })
  }
  const pesanSandi = errors.password ? 'password-error ' : hint ? 'password-hint ' : ''

  return (
    <>
      <div>
        <Field
          id="password"
          label={label}
          type="password"
          autoComplete="new-password"
          value={sandi}
          onChange={(e) => {
            onSandi(e.target.value)
            onErrors({ password: undefined, ulang: undefined })
          }}
          onCopy={tolak}
          onCut={tolak}
          onDragStart={tolak}
          error={errors.password}
          hint={hint}
          aria-describedby={`${pesanSandi}password-syarat`}
        />
        <ProgresSyaratSandi id="password-syarat" sandi={sandi} />
      </div>
      <div>
        <Field
          id="ulang"
          label={`Ulangi ${label.toLowerCase()}`}
          type="password"
          autoComplete="off"
          value={ulang}
          onChange={(e) => {
            onUlang(e.target.value)
            onErrors({ ulang: undefined })
          }}
          onPaste={tolakTempel}
          onDrop={tolakTempel}
          error={errors.ulang}
          aria-describedby={errors.ulang ? 'ulang-error ulang-progres' : 'ulang-progres'}
        />
        <ProgresUlangSandi id="ulang-progres" sandi={sandi} ulang={ulang} />
      </div>
    </>
  )
}
