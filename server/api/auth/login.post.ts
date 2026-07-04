export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const user = await getUserByUsername(String(body?.username ?? ''));
  if (!user || !verifyPassword(String(body?.password ?? ''), user.passwordHash)) {
    throw apiError(401, 'Неверный логин или пароль');
  }
  if (!user.isActive) throw apiError(403, 'Учётная запись отключена');

  const token = generateToken();
  const csrf = generateToken();
  const maxAgeSec = config.sessionTtlHours * 3600;
  await createSession(token, user.id, csrf, new Date(Date.now() + maxAgeSec * 1000));

  setCookie(event, config.sessionCookieName, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSec,
  });
  await addEvent(user.id, user.username, null, 'auth', 'Вход в систему');
  return buildMe(user, csrf);
});
