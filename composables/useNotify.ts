// Open-tasks counter for the header bell; refreshed by dashboard/tasks views.

const openTasks = ref(0);

export function useNotify() {
  return { openTasks };
}
