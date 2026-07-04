// Tiny toast queue: one visible message, auto-hides.

interface Toast { text: string; type: 'info' | 'error' | 'success' }

const toast = ref<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

export function useToast() {
  function showToast(text: string, type: Toast['type'] = 'info', ms = 2600) {
    toast.value = { text, type };
    clearTimeout(timer);
    timer = setTimeout(() => (toast.value = null), ms);
  }
  return { toast, showToast };
}
