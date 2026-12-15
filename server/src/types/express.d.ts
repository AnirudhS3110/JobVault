import type { PublicUser } from '../modules/auth/auth.service.js';

declare global {
  namespace Express {
    // req.user is the authenticated user, loaded from the session on every request.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface User extends PublicUser {}
  }
}
