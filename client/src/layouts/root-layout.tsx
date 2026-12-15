import { Outlet } from 'react-router-dom'

/** The root of the route tree. The frames (shell, public layout) are layout routes below it; see routes.tsx. */
export function RootLayout() {
  return <Outlet />
}
