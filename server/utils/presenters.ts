import type { RoleWithPerms, UserWithRoles } from './queries';

export function userOut(u: UserWithRoles) {
  return {
    id: u.id,
    username: u.username,
    full_name: u.fullName,
    is_active: u.isActive,
    created_at: u.createdAt,
    roles: u.roles,
  };
}

export function roleOut(r: RoleWithPerms) {
  return {
    id: r.id,
    key: r.key,
    name: r.name,
    description: r.description,
    is_system: r.isSystem,
    permissions: r.permissions,
  };
}
