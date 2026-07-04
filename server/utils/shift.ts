// Смена по времени сервера: 06–14 «№1 · утро», 14–22 «№2 · день», 22–06 «№3 · ночь».
const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function currentShift(fullName: string, username: string) {
  const now = new Date();
  const h = now.getHours();
  const [num, part] = h >= 6 && h < 14 ? [1, 'утро'] : h >= 14 && h < 22 ? [2, 'день'] : [3, 'ночь'];
  const p = (x: number) => String(x).padStart(2, '0');
  return {
    label: `Смена №${num} · ${part}`,
    date_label: `${RU_WEEKDAYS[now.getDay()]}, ${p(now.getDate())}.${p(now.getMonth() + 1)}.${now.getFullYear()}`,
    user_name: shortName(fullName, username),
  };
}

// «Алексей Ковалёв» → «А. Ковалёв».
function shortName(fullName: string, fallback: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${[...parts[0]][0]}. ${parts[parts.length - 1]}`;
  return fullName || fallback;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const nn = Math.abs(n) % 100;
  if (nn >= 11 && nn <= 14) return many;
  const d = Math.abs(n) % 10;
  if (d === 1) return one;
  if (d >= 2 && d <= 4) return few;
  return many;
}

export function formatThousands(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
