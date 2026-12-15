/** The public user object of `GET /api/auth/me` (docs/API.md "Authentication"). */
export interface AuthUser {
  id: string
  email: string
  name: string
  /** A Google image URL, or `null` when the account has none. */
  profilePicture: string | null
  createdAt: string
}
