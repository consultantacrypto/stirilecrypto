/** Romanian relative time for the homepage hero. Older than a week keeps the calendar label. */
export function heroTimeAgo(iso: string | null | undefined, nowMs: number): string | null {
  if (!iso?.trim()) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const elapsed = nowMs - then;
  if (elapsed < 0) return null;
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 45) return 'chiar acum';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `acum ${roCount(minutes, 'minut', 'minute')}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `acum ${roCount(hours, 'oră', 'ore')}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `acum ${roCount(days, 'zi', 'zile')}`;
  return null;
}

/** 1 oră, 2 ore, 20 de ore, 101 ore. */
function roCount(n: number, one: string, many: string): string {
  const mod = n % 100;
  if (n === 1) return `1 ${one}`;
  if (mod >= 2 && mod <= 19) return `${n} ${many}`;
  return `${n} de ${many}`;
}
