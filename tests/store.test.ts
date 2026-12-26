import { beforeEach, describe, expect, it } from 'vitest';
import { useExamStore } from '../src/store/examStore';
import { EXAM_DURATION_MS } from '../src/utils/timer';

describe('examStore lifecycle, scoring, timeout & training isolation', () => {
  beforeEach(() => {
    useExamStore.getState().resetExamForRetry();
  });

  it('rejects empty name and enters tutorial without starting timer', () => {
    expect(useExamStore.getState().submitName('   ')).toBe(false);
    expect(useExamStore.getState().currentPage).toBe('welcome');

    expect(useExamStore.getState().submitName('Алихан')).toBe(true);
    const st = useExamStore.getState();
    expect(st.participantName).toBe('Алихан');
    expect(st.currentPage).toBe('tutorial');
    expect(st.status).toBe('not_started');
    expect(st.deadlineAt).toBeNull();
  });

  it('starts absolute 60-minute timer only on startExam and never sums repeated attempts', () => {
    useExamStore.getState().submitName('Алихан');
    useExamStore.getState().startExam();

    const st1 = useExamStore.getState();
    expect(st1.status).toBe('in_progress');
    expect(st1.currentPage).toBe('map');
    expect(st1.deadlineAt! - st1.startedAt!).toBe(EXAM_DURATION_MS);

    // Check T03 twice — units must remain 8, NOT 16!
    useExamStore.getState().setTheoryDraft('T03', { selectedIndex: 0 });
    useExamStore.getState().checkTheoryAnswer('T03');
    useExamStore.getState().checkTheoryAnswer('T03');
    expect(useExamStore.getState().theoryAnswers.T03.units).toBe(8);
    expect(useExamStore.getState().theoryAnswers.T03.attempts).toBe(2);
  });

  it('invalidates stale practice units after editing verified code until re-checked', () => {
    useExamStore.getState().submitName('Алихан');
    useExamStore.getState().startExam();

    useExamStore.getState().setPracticeCode('P01', 'valid_code');
    useExamStore.getState().recordPracticeCheck('P01', {
      astCheck: { passed: true, missingRules: [], friendlyMessages: [] },
      tests: [],
      passedCount: 4,
      totalCount: 4,
      units: 8,
      allPassed: true,
      checkedAt: Date.now(),
      checkedCode: 'valid_code',
    });
    expect(useExamStore.getState().practiceTasks.P01.units).toBe(8);
    expect(useExamStore.getState().practiceTasks.P01.crystalEarned).toBe(true);

    // Edit code without rechecking
    useExamStore.getState().setPracticeCode('P01', 'broken_code');
    expect(useExamStore.getState().practiceTasks.P01.dirtySinceCheck).toBe(true);
    expect(useExamStore.getState().practiceTasks.P01.units).toBe(0);
    expect(useExamStore.getState().practiceTasks.P01.crystalEarned).toBe(false);
  });

  it('auto-finishes expired deadline once, locks edits, and keeps training isolated from official snapshot', () => {
    useExamStore.getState().submitName('Аяна');
    useExamStore.getState().startExam();
    useExamStore.getState().setTheoryDraft('T03', { selectedIndex: 0 });
    useExamStore.getState().checkTheoryAnswer('T03');

    // Simulate expired deadline (e.g. after reload past 60 min)
    useExamStore.setState({ deadlineAt: Date.now() - 1000 });
    const expired = useExamStore.getState().checkDeadlineExpiration();
    expect(expired).toBe(true);

    const finished = useExamStore.getState();
    expect(finished.status).toBe('finished');
    expect(finished.finishReason).toBe('timeout');
    expect(finished.currentPage).toBe('result');
    expect(finished.finishedSnapshot?.totalUnits).toBe(8);
    expect(finished.finishedSnapshot?.passed).toBe(false);

    // Calling expiration again is idempotent
    expect(useExamStore.getState().checkDeadlineExpiration()).toBe(false);

    // Exam edits are blocked after finish
    useExamStore.getState().setTheoryDraft('T04', { selectedIndex: 1 });
    useExamStore.getState().checkTheoryAnswer('T04');
    expect(useExamStore.getState().theoryAnswers.T04.units).toBe(0);

    // Post-exam training runs separately and never mutates finishedSnapshot
    useExamStore.getState().startTraining();
    expect(useExamStore.getState().training?.active).toBe(true);
    useExamStore.getState().setTheoryDraft('T04', { selectedIndex: 1 });
    useExamStore.getState().checkTheoryAnswer('T04');
    expect(useExamStore.getState().training?.totalUnits).toBe(16);
    expect(useExamStore.getState().finishedSnapshot?.totalUnits).toBe(8);
  });
});
