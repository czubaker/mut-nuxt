import { reportList } from '../../utils/reports';

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'module:reports');
  return reportList();
});
