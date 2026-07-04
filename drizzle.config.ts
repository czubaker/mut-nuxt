import type { Config } from 'drizzle-kit';

// Real migrations (drizzle-kit). At runtime a Nitro plugin also applies an
// idempotent schema on boot so a fresh DB works without a separate step.
export default {
  schema: './server/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgres://mut:mut@localhost:5432/mut',
  },
} satisfies Config;
