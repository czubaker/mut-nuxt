import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

export function hashPassword(pw: string): string {
  return bcrypt.hashSync(pw, 10);
}

export function verifyPassword(pw: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(pw, hash);
  } catch {
    return false;
  }
}

export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}
