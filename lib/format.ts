// Display formatting shared by all views (Russian locale, tenge, quantities).

const NBSP = ' '; // narrow no-break space for digit groups

export function fmtInt(n: number): string {
  const s = String(Math.trunc(Math.abs(n)));
  return (n < 0 ? '−' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

// Quantities: up to 3 decimals, trailing zeros trimmed.
export function fmtQty(n: number | null | undefined): string {
  if (n == null) return '—';
  const fixed = Number(n).toFixed(3).replace(/\.?0+$/, '');
  const [int, frac] = fixed.split('.');
  return fmtInt(Number(int)) + (frac ? ',' + frac : '');
}

export function fmtMoney(n: number | null | undefined): string {
  if (n == null) return '—';
  return fmtInt(Math.round(Number(n))) + `${NBSP}₸`;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const nn = Math.abs(n) % 100;
  if (nn >= 11 && nn <= 14) return many;
  const d = Math.abs(n) % 10;
  if (d === 1) return one;
  if (d >= 2 && d <= 4) return few;
  return many;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Ожидает', in_progress: 'В работе', picking: 'Сборка',
  done: 'Завершён', active: 'Активна', open: 'Открыта',
};

export const statusLabel = (s: string) => STATUS_LABELS[s] || s;

const ROLE_LABELS: Record<string, string> = {
  admin: 'Администратор',
  storekeeper: 'Кладовщик',
  analyst: 'Аналитик',
};

export const roleLabel = (key: string) => ROLE_LABELS[key] || key;

export function statusClass(s: string): string {
  if (s === 'done') return 'status-done';
  if (s === 'pending') return 'status-pending';
  return 'status-progress';
}

// Values coming from generic report rows: numbers get grouping, rest as-is.
export function fmtCell(v: unknown): string {
  if (typeof v === 'number') return Number.isInteger(v) ? fmtInt(v) : fmtQty(v);
  if (v == null) return '—';
  return String(v);
}
