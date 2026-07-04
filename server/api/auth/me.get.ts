export default defineEventHandler(async (event) => {
  const { user, session } = await requireUser(event);
  return buildMe(user, session.csrfToken);
});
