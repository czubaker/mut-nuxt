export default defineEventHandler(async (event) => {
  await requireUser(event);
  return completeTask(requireIdParam(event));
});
