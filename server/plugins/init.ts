import { runMigrations } from '../utils/migrate';
import { seed } from '../utils/seed';
import { deleteExpiredSessions } from '../utils/queries';

// Runs once at Nitro startup: apply schema, seed, and start the session sweep.
export default defineNitroPlugin(async () => {
  await runMigrations();
  await seed();
  setInterval(() => {
    deleteExpiredSessions().catch(() => {});
  }, 3600_000);
});
