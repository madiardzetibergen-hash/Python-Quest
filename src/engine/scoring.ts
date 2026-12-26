import type {
  PracticeTaskState,
  TheoryAnswerState,
} from './types';

export const UNITS_PER_POINT = 10;
export const THEORY_MAX_UNITS = 80; // 10 * 8 = 8.0 points
export const PRACTICE_MAX_UNITS = 40; // 5 * 8 = 4.0 points
export const EXAM_MAX_UNITS = THEORY_MAX_UNITS + PRACTICE_MAX_UNITS; // 120 = 12.0 points
export const EXAM_PASS_UNITS = 70; // 7.0 points (6.8 = 68 units MUST NOT pass)
export const QUESTION_MAX_UNITS = 8; // 0.8 points
export const FREE_CRITERION_UNITS = 4; // 0.4 points
export const PRACTICE_TEST_UNITS = 2; // 0.2 points

/**
 * Formats integer tenths (e.g. 96 -> "9,6", 70 -> "7", 0 -> "0", 120 -> "12").
 * Never rounds 68 up to 7.
 */
export function formatUnits(units: number): string {
  const safe = Math.max(0, Math.round(units));
  const whole = Math.floor(safe / UNITS_PER_POINT);
  const frac = safe % UNITS_PER_POINT;
  if (frac === 0) {
    return `${whole}`;
  }
  return `${whole},${frac}`;
}

export function formatScoreOutOf(units: number, maxUnits: number): string {
  return `${formatUnits(units)} / ${formatUnits(maxUnits)}`;
}

export function formatScoreOutOf12(units: number): string {
  return formatScoreOutOf(units, EXAM_MAX_UNITS);
}

export function isExamPassed(totalUnits: number): boolean {
  return Math.round(totalUnits) >= EXAM_PASS_UNITS;
}

export function calculateTheoryUnits(
  answers: Record<string, TheoryAnswerState>,
): number {
  let sum = 0;
  for (const ans of Object.values(answers)) {
    sum += Math.max(0, Math.min(QUESTION_MAX_UNITS, Math.round(ans.units)));
  }
  return Math.min(THEORY_MAX_UNITS, sum);
}

export function calculatePracticeUnits(
  tasks: Record<string, PracticeTaskState>,
): number {
  let sum = 0;
  for (const task of Object.values(tasks)) {
    // Only count active verified units (dirty edits invalidate stale points until re-checked)
    if (task.dirtySinceCheck) continue;
    sum += Math.max(0, Math.min(QUESTION_MAX_UNITS, Math.round(task.units)));
  }
  return Math.min(PRACTICE_MAX_UNITS, sum);
}

export function calculateTotalUnits(
  answers: Record<string, TheoryAnswerState>,
  tasks: Record<string, PracticeTaskState>,
): { theoryUnits: number; practiceUnits: number; totalUnits: number } {
  const theoryUnits = calculateTheoryUnits(answers);
  const practiceUnits = calculatePracticeUnits(tasks);
  return {
    theoryUnits,
    practiceUnits,
    totalUnits: Math.min(EXAM_MAX_UNITS, theoryUnits + practiceUnits),
  };
}

export function countTheoryCompleted(
  answers: Record<string, TheoryAnswerState>,
): { checked: number; skipped: number; attempted: number; total: number } {
  const list = Object.values(answers);
  let checked = 0;
  let skipped = 0;
  for (const item of list) {
    if (item.status === 'checked') checked += 1;
    else if (item.status === 'skipped') skipped += 1;
  }
  return {
    checked,
    skipped,
    attempted: checked + skipped,
    total: list.length,
  };
}

export function countPracticeCompleted(
  tasks: Record<string, PracticeTaskState>,
): { attempted: number; solved: number; crystals: string[]; total: number } {
  const list = Object.values(tasks);
  let attempted = 0;
  let solved = 0;
  const crystals: string[] = [];
  for (const task of list) {
    if (task.attempts > 0) attempted += 1;
    if (!task.dirtySinceCheck && task.crystalEarned && task.units === QUESTION_MAX_UNITS) {
      solved += 1;
      crystals.push(task.challengeId);
    }
  }
  return { attempted, solved, crystals, total: list.length };
}

/**
 * Practice island unlocks after all 10 theory questions have been attempted or skipped.
 */
export function isPracticeUnlocked(
  answers: Record<string, TheoryAnswerState>,
): boolean {
  const { attempted, total } = countTheoryCompleted(answers);
  return total > 0 && attempted >= total;
}

/**
 * Final castle unlocks after all 5 practice tasks have at least 1 check attempt
 * (even if some have partial/0 score — per spec).
 */
export function isFinalUnlocked(
  answers: Record<string, TheoryAnswerState>,
  tasks: Record<string, PracticeTaskState>,
): boolean {
  if (!isPracticeUnlocked(answers)) return false;
  const { attempted, total } = countPracticeCompleted(tasks);
  return total > 0 && attempted >= total;
}

export function hasManualReviewTheoryItems(
  answers: Record<string, TheoryAnswerState>,
): boolean {
  return Object.values(answers).some(
    (ans) => ans.status === 'checked' && Boolean(ans.evaluation?.needsManualReview),
  );
}
