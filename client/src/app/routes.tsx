import type { RouteObject } from 'react-router-dom'
import { NotFoundPage } from '@/app/pages/not-found-page'
import type { RouteHandle } from '@/app/route-handle'
import { TrackerPage } from '@/features/applications/tracker-page'
import { LoginPage } from '@/features/auth/login-page'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/auth/route-guards'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { ContributionsPage } from '@/features/contributions/contributions-page'
import { EditJobPage } from '@/features/contributions/edit-job-page'
import { AddJobPage } from '@/features/extraction/add-job-page'
import { ExplorePage } from '@/features/jobs/explore-page'
import { JobDetailPage } from '@/features/jobs/job-detail-page'
import { ProfilePage } from '@/features/profile/profile-page'
import { AppShell } from '@/layouts/app-shell'
import { PublicLayout } from '@/layouts/public-layout'
import { RootLayout } from '@/layouts/root-layout'
import { SiteLayout } from '@/layouts/site-layout'

// Development only: the shared building blocks in every state. The import() sits inside the DEV check, so
// the production build contains neither the route nor the page (checked by searching dist/).
const developmentRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        handle: { title: 'Components' } satisfies RouteHandle,
        lazy: async () => {
          const { ComponentsGalleryPage } = await import('@/app/pages/components-gallery-page')
          return { Component: ComponentsGalleryPage }
        },
      },
    ]
  : []

// Each stage adds its own routes here, and only routes that exist (no placeholder pages).
// Pages for signed-in users go inside the AppShell under ProtectedRoute, and their nav item goes in
// layouts/nav-items.ts; /login is for visitors only.
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      {
        element: <PublicOnlyRoute />,
        children: [{ element: <PublicLayout />, children: [{ path: 'login', handle: { title: 'Sign in' } satisfies RouteHandle, element: <LoginPage /> }] }],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, handle: { title: 'Dashboard' } satisfies RouteHandle, element: <DashboardPage /> },
              { path: 'explore', handle: { title: 'Explore jobs' } satisfies RouteHandle, element: <ExplorePage /> },
              // `jobs/new` is a static segment, so it wins over `jobs/:id` (and "new" is not a job id anyway).
              { path: 'jobs/new', handle: { title: 'Add job' } satisfies RouteHandle, element: <AddJobPage /> },
              // A job's own title is not known when the route matches, so every job page shares one title.
              { path: 'jobs/:id', handle: { title: 'Job' } satisfies RouteHandle, element: <JobDetailPage /> },
              { path: 'tracker', handle: { title: 'Tracker' } satisfies RouteHandle, element: <TrackerPage /> },
              { path: 'contributions', handle: { title: 'My contributions' } satisfies RouteHandle, element: <ContributionsPage /> },
              // Reached from the user menu, so it has no navigation item.
              { path: 'profile', handle: { title: 'Profile' } satisfies RouteHandle, element: <ProfilePage /> },
              { path: 'contributions/:id/edit', handle: { title: 'Edit job' } satisfies RouteHandle, element: <EditJobPage /> },
              ...developmentRoutes,
            ],
          },
        ],
      },
      { element: <SiteLayout />, children: [{ path: '*', handle: { title: 'Page not found' } satisfies RouteHandle, element: <NotFoundPage /> }] },
    ],
  },
]
