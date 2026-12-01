import { HeadContent, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import { DEFAULT_THEME } from '#/lib/pengaturan-validation'
import type { Theme } from '#/lib/pengaturan-validation'
import { useTemaLokal } from '#/lib/tema'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Ngaji Progress — Catat Setoran',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  // Tema guru yang sedang masuk (dari beforeLoad layout _app → getCurrentTeacher).
  // Halaman tanpa login (masuk, daftar, lupa sandi) memakai bawaan: ikuti sistem.
  // Pilihan yang baru diklik di Pengaturan (useTemaLokal) didahulukan agar tidak berkedip.
  const teacher = useRouterState({
    select: (s) => {
      const ctx = s.matches.find((m) => m.routeId === '/_app')?.context as
        | { teacher?: { id: string; theme: Theme } }
        | undefined
      return ctx?.teacher ? { id: ctx.teacher.id, theme: ctx.teacher.theme } : null
    },
    structuralSharing: true,
  })
  const lokal = useTemaLokal(teacher?.id)
  const theme = teacher ? (lokal ?? teacher.theme) : DEFAULT_THEME
  return (
    <html lang="id" data-theme={theme}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
