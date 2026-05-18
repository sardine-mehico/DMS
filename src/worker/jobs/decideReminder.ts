export interface ReminderDecision {
  which: 1 | 2;
  threshold: number;
}

export function decideReminder(
  thresholds: number[],
  daysUntil: number,
  sent1: boolean,
  sent2: boolean,
): ReminderDecision | null {
  if (!thresholds || thresholds.length === 0) return null;
  const sorted = [...thresholds].sort((a, b) => b - a);
  const [t1, t2] = [sorted[0], sorted[1]];
  if (t1 !== undefined && daysUntil <= t1 && !sent1)
    return { which: 1, threshold: t1 };
  if (t2 !== undefined && daysUntil <= t2 && !sent2)
    return { which: 2, threshold: t2 };
  return null;
}
