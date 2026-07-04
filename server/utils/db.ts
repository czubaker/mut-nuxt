import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../db/schema';
import { config } from './config';

let _pool: Pool | undefined;
let _db: ReturnType<typeof drizzle> | undefined;

export function usePool(): Pool {
  if (!_pool) _pool = new Pool({ connectionString: config.databaseUrl });
  return _pool;
}

export function useDb() {
  if (!_db) _db = drizzle(usePool(), { schema });
  return _db;
}

export type DB = ReturnType<typeof useDb>;
