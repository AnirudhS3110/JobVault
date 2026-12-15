import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { logoutRequest } from '@/features/auth/auth-api'
import { endSession } from '@/features/auth/session'

/**
 * Signs out (`POST /api/auth/logout`). On success the session ends and the route guards send the user to
 * /login. On failure the user stays signed in and is told, so the screen never lies about the session.
 */
export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: logoutRequest,
    onSuccess: () => {
      endSession(queryClient)
    },
    onError: () => {
      toast.error('We couldn’t sign you out. Please try again.')
    },
  })
}
