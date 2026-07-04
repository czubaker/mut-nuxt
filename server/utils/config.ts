function env(key: string, def: string): string {
  const v = process.env[key];
  return v === undefined || v === '' ? def : v;
}

export const config = {
  databaseUrl: env('DATABASE_URL', 'postgres://mut:mut@localhost:5432/mut'),

  sessionCookieName: env('SESSION_COOKIE_NAME', 'session_id'),
  sessionTtlHours: Number(env('SESSION_TTL_HOURS', '168')),
  cookieSecure: env('COOKIE_SECURE', 'false') === 'true',

  adminUsername: env('ADMIN_USERNAME', 'admin'),
  adminPassword: env('ADMIN_PASSWORD', 'admin12345'),
  adminFullName: env('ADMIN_FULL_NAME', 'Administrator'),

  onecAuth: env('ONEC_AUTH', ''),
  onecUser: env('ONEC_USER', ''),
  onecPassword: env('ONEC_PASSWORD', ''),
  onecBaseUrl: env('ONEC_BASE_URL', ''),

  // Загрузка демо-набора при первом старте (только на пустом каталоге).
  seedDemo: env('SEED_DEMO', 'true') === 'true',
};
