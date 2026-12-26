import { describe, expect, it } from 'vitest';
import {
  calculateTotalUnits,
  EXAM_MAX_UNITS,
  EXAM_PASS_UNITS,
  formatScoreOutOf12,
  formatUnits,
  isExamPassed,
  isFinalUnlocked,
  isPracticeUnlocked,
} from '../src/engine/scoring';
import type { PracticeTaskState, TheoryAnswerState } from '../src/engine/types';
import { buildPdfFilename, toSafeFileSlug } from '../src/utils/storage';
import { detectTimerWarning, EXAM_DURATION_MS, formatClock, getRemainingMs } from '../src/utils/timer';

describe('scoring & formatting', () => {
  it('formats integer tenths accurately with Russian decimal comma', () => {
    expect(formatUnits(0)).toBe('0');
    expect(formatUnits(4)).toBe('0,4');
    expect(formatUnits(8)).toBe('0,8');
    expect(formatUnits(68)).toBe('6,8');
    expect(formatUnits(70)).toBe('7');
    expect(formatUnits(96)).toBe('9,6');
    expect(formatUnits(120)).toBe('12');
    expect(formatScoreOutOf12(68)).toBe('6,8 / 12');
    expect(formatScoreOutOf12(120)).toBe('12 / 12');
  });

  it('never rounds 6,8 (68 units) up to pass threshold 7 (70 units)', () => {
    expect(EXAM_MAX_UNITS).toBe(120);
    expect(EXAM_PASS_UNITS).toBe(70);
    expect(isExamPassed(0)).toBe(false);
    expect(isExamPassed(68)).toBe(false);
    expect(isExamPassed(69)).toBe(false);
    expect(isExamPassed(70)).toBe(true);
    expect(isExamPassed(120)).toBe(true);
  });

  it('ignores stale practice units when code is dirty since last check', () => {
    const theory: Record<string, TheoryAnswerState> = {
      T01: {
        questionId: 'T01',
        status: 'checked',
        selectedIndex: null,
        freeText: 'ok',
        units: 8,
        attempts: 1,
        hintUsed: false,
        evaluation: null,
      },
    };
    const practice: Record<string, PracticeTaskState> = {
      P01: {
        challengeId: 'P01',
        code: 'edited',
        lastCheckedCode: 'old',
        dirtySinceCheck: true,
        units: 8,
        attempts: 1,
        maxHintLevel: 0,
        lastCheck: null,
        crystalEarned: true,
      },
      P02: {
        challengeId: 'P02',
        code: 'ok',
        lastCheckedCode: 'ok',
        dirtySinceCheck: false,
        units: 8,
        attempts: 1,
        maxHintLevel: 0,
        lastCheck: null,
        crystalEarned: true,
      },
    };

    const totals = calculateTotalUnits(theory, practice);
    expect(totals.theoryUnits).toBe(8);
    expect(totals.practiceUnits).toBe(8);
    expect(totals.totalUnits).toBe(16);
  });

  it('unlocks practice after all theory attempted/skipped, and final after all practice attempted', () => {
    const theory: Record<string, TheoryAnswerState> = {
      T01: {
        questionId: 'T01',
        status: 'checked',
        selectedIndex: 0,
        freeText: '',
        units: 8,
        attempts: 1,
        hintUsed: false,
        evaluation: null,
      },
      T02: {
        questionId: 'T02',
        status: 'unanswered',
        selectedIndex: null,
        freeText: '',
        units: 0,
        attempts: 0,
        hintUsed: false,
        evaluation: null,
      },
    };
    const practice: Record<string, PracticeTaskState> = {
      P01: {
        challengeId: 'P01',
        code: '',
        lastCheckedCode: null,
        dirtySinceCheck: false,
        units: 0,
        attempts: 0,
        maxHintLevel: 0,
        lastCheck: null,
        crystalEarned: false,
      },
    };

    expect(isPracticeUnlocked(theory)).toBe(false);
    expect(isFinalUnlocked(theory, practice)).toBe(false);

    theory.T02.status = 'skipped';
    expect(isPracticeUnlocked(theory)).toBe(true);
    expect(isFinalUnlocked(theory, practice)).toBe(false);

    practice.P01.attempts = 1;
    expect(isFinalUnlocked(theory, practice)).toBe(true);
  });
});

describe('timer & filename utils', () => {
  it('calculates remaining ms and formats clock', () => {
    const start = 1_700_000_000_000;
    const deadline = start + EXAM_DURATION_MS;
    expect(formatClock(getRemainingMs(deadline, start))).toBe('60:00');
    expect(formatClock(getRemainingMs(deadline, start + 60_000))).toBe('59:00');
    expect(formatClock(getRemainingMs(deadline, deadline + 5000))).toBe('00:00');
  });

  it('triggers warnings at 10, 5, and 1 minutes remaining', () => {
    const shown = { m10: false, m5: false, m1: false };
    expect(detectTimerWarning(11 * 60 * 1000, shown)).toBeNull();
    expect(detectTimerWarning(10 * 60 * 1000, shown)).toBe('m10');
    shown.m10 = true;
    expect(detectTimerWarning(5 * 60 * 1000, shown)).toBe('m5');
    shown.m5 = true;
    expect(detectTimerWarning(60 * 1000, shown)).toBe('m1');
  });

  it('transliterates Cyrillic names into safe PDF filenames', () => {
    expect(toSafeFileSlug('Алихан')).toBe('alikhan');
    expect(toSafeFileSlug('Аяна С.')).toBe('ayana-s');
    const filename = buildPdfFilename('Алихан', Date.UTC(2026, 11, 26, 12, 0, 0));
    expect(filename).toMatch(/^python-quest-alikhan-2026-12-26\.pdf$/);
  });
});
