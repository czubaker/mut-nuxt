import { createError, getCookie, getHeader, type H3Event } from 'h3';
import { config } from './config';
import { getSession, getUserById, permissionKeys, type UserWithRoles } from './queries';
import { modulesFor } from './modules';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Error shaped so the client always finds a message in `data.detail`.
// (statusMessage is left ASCII — the HTTP reason phrase can't hold Cyrillic.)
export function apiError(statusCode: number, detail: string) {
  return createError({ statusCode, message: detail, data: { detail } });
}

export interface AuthContext {
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
  user: UserWithRoles;
  perms: Set<string>;
}

// Authenticates the request, enforces CSRF on unsafe methods, and returns the
// session/user/permissions.
export async function requireUser(event: H3Event): Promise<AuthContext> {
  const token = getCookie(event, config.sessionCookieName);
  if (!token) throw apiError(401, 'Not authenticated');

  const session = await getSession(token);
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) {
    throw apiError(401, 'Not authenticated');
  }

  if (UNSAFE.has(event.method)) {
    if (getHeader(event, 'x-csrf-token') !== session.csrfToken) {
      throw apiError(403, 'Invalid CSRF token');
    }
  }

  const user = await getUserById(session.userId);
  if (!user || !user.isActive) throw apiError(401, 'Inactive or unknown user');

  return { session, user, perms: await permissionKeys(user.id) };
}

export async function requirePermission(event: H3Event, permission: string): Promise<AuthContext> {
  const ctx = await requireUser(event);
  if (!ctx.perms.has(permission)) throw apiError(403, `Missing permission: ${permission}`);
  return ctx;
}

// /auth/me payload (snake_case matches the client contract).
export async function buildMe(user: UserWithRoles, csrfToken: string) {
  const perms = await permissionKeys(user.id);
  // Hide modules switched off in the admin (unknown keys count as on).
  const { enabledModules } = await import('./wms');
  const enabled = await enabledModules();
  const mods = modulesFor(perms).filter((m) => !(m.key in enabled) || enabled[m.key]);
  return {
    id: user.id,
    username: user.username,
    full_name: user.fullName,
    roles: user.roles,
    permissions: [...perms].sort(),
    modules: mods,
    csrf_token: csrfToken,
  };
}
