import { useAuthStore } from '~/stores/auth';

// Client-side guard (SPA mode): loads /me once, then gates routes by the page's
// `permission` / `anyPermission` meta. The server enforces the real checks.
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore();
  if (!auth.ready) await auth.fetchMe();

  if (to.meta.public === true) {
    if (auth.isAuthenticated && to.path === '/login') return navigateTo('/');
    return;
  }
  if (!auth.isAuthenticated) return navigateTo('/login');

  const perm = to.meta.permission as string | undefined;
  if (perm && !auth.can(perm)) return navigateTo('/forbidden');

  const anyPerm = to.meta.anyPermission as string[] | undefined;
  if (anyPerm && !anyPerm.some((p) => auth.can(p))) return navigateTo('/forbidden');
});
