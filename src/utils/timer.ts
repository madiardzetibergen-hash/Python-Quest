export const EXAM_DURATION_MINUTES = 60;
export const EXAM_DURATION_MS = EXAM_DURATION_MINUTES * 60 * 1000;

export type TimerWarningKey = 'm10' | 'm5' | 'm1';

export function getRemainingMs(deadlineAt: number | null, now: number = Date.now()): number {
  if (deadlineAt === null) {
    return EXAM_DURATION_MS;
  }
  return Math.max(0, deadlineAt - now);
}

export function getElapsedMs(
  startedAt: number | null,
  endTime: number | null = Date.now(),
): number {
  if (startedAt === null || endTime === null) {
    return 0;
  }
  return Math.max(0, Math.min(EXAM_DURATION_MS, endTime - startedAt));
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatElapsedClock(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function detectTimerWarning(
  remainingMs: number,
  shown: Record<TimerWarningKey, boolean>,
): TimerWarningKey | null {
  if (remainingMs <= 0) return null;
  if (remainingMs <= 60 * 1000 && !shown.m1) return 'm1';
  if (remainingMs <= 5 * 60 * 1000 && !shown.m5) return 'm5';
  if (remainingMs <= 10 * 60 * 1000 && !shown.m10) return 'm10';
  return null;
}

export function getTimerWarningMessage(key: TimerWarningKey): string {
  switch (key) {
    case 'm10':
      return 'Осталось 10 минут до завершения экзамена! Проверь, все ли задания решены.';
    case 'm5':
      return 'Осталось 5 минут! Самое время проверить код и переходить в Замок Финал.';
    case 'm1':
      return 'Осталась 1 минута! Все уже сохранённые баллы автоматически войдут в результат.';
  }
}
