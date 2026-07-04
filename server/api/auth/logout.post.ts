export default defineEventHandler(async (event) => {
  const { session } = await requireUser(event);
  await deleteSession(session.token);
  deleteCookie(event, config.sessionCookieName, { path: '/' });
  setResponseStatus(event, 204);
  return null;
});
