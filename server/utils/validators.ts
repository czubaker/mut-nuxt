import { apiError } from './auth';
import { countValidPermissionKeys, countValidRoleIds } from './queries';

export async function assertRolesExist(ids: number[]) {
  const uniq = [...new Set(ids)];
  if ((await countValidRoleIds(ids)) !== uniq.length) {
    throw apiError(400, 'Одна или несколько ролей не найдены');
  }
}

export async function assertPermsExist(keys: string[]) {
  const uniq = [...new Set(keys)];
  if ((await countValidPermissionKeys(keys)) !== uniq.length) {
    throw apiError(400, 'Указаны несуществующие права');
  }
}
