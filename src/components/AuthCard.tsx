// Kerangka tampilan halaman masuk/daftar. Komponen input ada di #/components/FormField.
import type { ReactNode } from 'react'

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-emerald-50/50 px-4 py-10 text-slate-800">
      <div className="w-full max-w-sm">
        <p className="text-center text-xs font-semibold uppercase tracking-wide text-emerald-700">Ngaji Progress</p>
        <h1 className="mt-1 text-center text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-center text-sm text-slate-500">{subtitle}</p>
        <div className="mt-6 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm md:p-6">{children}</div>
      </div>
    </div>
  )
}
