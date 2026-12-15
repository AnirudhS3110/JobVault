import type { RouteObject } from 'react-router-dom'
import { HomePage } from '@/app/pages/home-page'
import { NotFoundPage } from '@/app/pages/not-found-page'
import { RootLayout } from '@/layouts/root-layout'

// Each stage adds its own routes here, and only routes that exist (no placeholder pages).
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
