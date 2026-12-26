import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { practiceData, theoryData } from '../data/examData';
import { evaluateTheoryQuestion } from '../engine/evaluation';
import {
  calculateTotalUnits,
  countPracticeCompleted,
  hasManualReviewTheoryItems,
  isExamPassed,
  isFinalUnlocked,
  isPracticeUnlocked,
} from '../engine/scoring';
import type {
  ExamSettings,
  ExamSnapshot,
  ExamStatus,
  FinishReason,
  PageId,
  PracticeCheckOutcome,
  PracticeTaskState,
  TheoryAnswerState,
  TrainingState,
} from '../engine/types';
import { generateSessionId, STORAGE_KEY } from '../utils/storage';
import { EXAM_DURATION_MS, getElapsedMs, type TimerWarningKey } from '../utils/timer';

function createInitialTheoryAnswers(): Record<string, TheoryAnswerState> {
  const map: Record<string, TheoryAnswerState> = {};
  for (const q of theoryData.questions) {
    map[q.id] = {
      questionId: q.id,
      status: 'unanswered',
      selectedIndex: null,
      freeText: '',
      units: 0,
      attempts: 0,
      hintUsed: false,
      evaluation: null,
    };
  }
  return map;
}

function createInitialPracticeTasks(): Record<string, PracticeTaskState> {
  const map: Record<string, PracticeTaskState> = {};
  for (const ch of practiceData.challenges) {
    map[ch.id] = {
      challengeId: ch.id,
      code: ch.starterCode,
      lastCheckedCode: null,
      dirtySinceCheck: false,
      units: 0,
      attempts: 0,
      maxHintLevel: 0,
      lastCheck: null,
      crystalEarned: false,
    };
  }
  return map;
}

function detectInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function cloneRecord<T>(obj: Record<string, T>): Record<string, T> {
  return JSON.parse(JSON.stringify(obj)) as Record<string, T>;
}

export interface ExamStoreState {
  sessionId: string;
  participantName: string;
  status: ExamStatus;
  startedAt: number | null;
  deadlineAt: number | null;
  finishedAt: number | null;
  finishReason: FinishReason;
  currentPage: PageId;
  questionIndex: number;
  practiceIndex: number;
  theoryAnswers: Record<string, TheoryAnswerState>;
  practiceTasks: Record<string, PracticeTaskState>;
  warningsShown: Record<TimerWarningKey, boolean>;
  settings: ExamSettings;
  finishedSnapshot: ExamSnapshot | null;
  training: TrainingState | null;

  // Actions
  submitName: (rawName: string) => boolean;
  startExam: () => void;
  navigateTo: (page: PageId) => void;
  setQuestionIndex: (index: number) => void;
  setPracticeIndex: (index: number) => void;

  setTheoryDraft: (
    questionId: string,
    draft: { selectedIndex?: number | null; freeText?: string },
  ) => void;
  checkTheoryAnswer: (questionId: string) => void;
  skipTheoryQuestion: (questionId: string) => void;
  markTheoryHintUsed: (questionId: string) => void;

  setPracticeCode: (challengeId: string, code: string) => void;
  recordPracticeCheck: (challengeId: string, outcome: PracticeCheckOutcome) => void;
  revealPracticeHint: (challengeId: string) => void;
  resetPracticeCode: (challengeId: string) => void;

  finishExam: (reason: Exclude<FinishReason, null>) => void;
  checkDeadlineExpiration: () => boolean;
  markWarningShown: (key: TimerWarningKey) => void;

  startTraining: () => void;
  exitTrainingToResult: () => void;
  resetExamForRetry: () => void;
  updateSettings: (partial: Partial<ExamSettings>) => void;
}

function buildInitialSessionState() {
  return {
    sessionId: generateSessionId(),
    participantName: '',
    status: 'not_started' as ExamStatus,
    startedAt: null as number | null,
    deadlineAt: null as number | null,
    finishedAt: null as number | null,
    finishReason: null as FinishReason,
    currentPage: 'welcome' as PageId,
    questionIndex: 0,
    practiceIndex: 0,
    theoryAnswers: createInitialTheoryAnswers(),
    practiceTasks: createInitialPracticeTasks(),
    warningsShown: { m10: false, m5: false, m1: false },
    finishedSnapshot: null as ExamSnapshot | null,
    training: null as TrainingState | null,
  };
}

export const useExamStore = create<ExamStoreState>()(
  persist(
    (set, get) => ({
      ...buildInitialSessionState(),
      settings: {
        soundEnabled: false,
        reducedMotion: detectInitialReducedMotion(),
        avatar: 'hero-boy',
      },

      submitName: (rawName: string) => {
        const cleaned = rawName.trim();
        if (!cleaned) return false;
        set({
          participantName: cleaned,
          currentPage: 'tutorial',
        });
        return true;
      },

      startExam: () => {
        const state = get();
        if (state.status === 'in_progress') {
          set({ currentPage: 'map' });
          return;
        }
        const now = Date.now();
        set({
          sessionId: state.sessionId || generateSessionId(),
          status: 'in_progress',
          startedAt: now,
          deadlineAt: now + EXAM_DURATION_MS,
          finishedAt: null,
          finishReason: null,
          currentPage: 'map',
          questionIndex: 0,
          practiceIndex: 0,
          theoryAnswers: createInitialTheoryAnswers(),
          practiceTasks: createInitialPracticeTasks(),
          warningsShown: { m10: false, m5: false, m1: false },
          finishedSnapshot: null,
          training: null,
        });
      },

      navigateTo: (page: PageId) => {
        const state = get();
        if (page === 'welcome') {
          if (state.status === 'not_started') {
            set({ currentPage: 'welcome' });
          }
          return;
        }
        if (page === 'tutorial') {
          if (state.status === 'not_started' && state.participantName.trim()) {
            set({ currentPage: 'tutorial' });
          }
          return;
        }

        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) {
          if (page === 'result') {
            set({ currentPage: 'result' });
          }
          return;
        }

        if (state.status === 'not_started') {
          return;
        }

        const activeAnswers = isTraining && state.training ? state.training.theoryAnswers : state.theoryAnswers;
        const activeTasks = isTraining && state.training ? state.training.practiceTasks : state.practiceTasks;

        if (page === 'practice' && !isTraining && !isPracticeUnlocked(activeAnswers)) {
          return;
        }
        if (page === 'result' && !isTraining && state.status === 'in_progress') {
          if (!isFinalUnlocked(activeAnswers, activeTasks)) {
            return;
          }
        }

        set({ currentPage: page });
      },

      setQuestionIndex: (index: number) => {
        const clamped = Math.max(0, Math.min(theoryData.questions.length - 1, index));
        set({ questionIndex: clamped });
      },

      setPracticeIndex: (index: number) => {
        const clamped = Math.max(0, Math.min(practiceData.challenges.length - 1, index));
        set({ practiceIndex: clamped });
      },

      setTheoryDraft: (questionId, draft) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const targetMap =
          isTraining && state.training ? state.training.theoryAnswers : state.theoryAnswers;
        const current = targetMap[questionId];
        if (!current) return;

        const nextAnswer: TheoryAnswerState = {
          ...current,
          selectedIndex: draft.selectedIndex !== undefined ? draft.selectedIndex : current.selectedIndex,
          freeText: draft.freeText !== undefined ? draft.freeText : current.freeText,
        };

        if (isTraining && state.training) {
          const nextAnswers = { ...state.training.theoryAnswers, [questionId]: nextAnswer };
          set({
            training: {
              ...state.training,
              theoryAnswers: nextAnswers,
            },
          });
        } else {
          set({
            theoryAnswers: {
              ...state.theoryAnswers,
              [questionId]: nextAnswer,
            },
          });
        }
      },

      checkTheoryAnswer: (questionId) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const question = theoryData.questions.find((q) => q.id === questionId);
        if (!question) return;

        const targetMap =
          isTraining && state.training ? state.training.theoryAnswers : state.theoryAnswers;
        const current = targetMap[questionId];
        if (!current) return;

        const evaluation = evaluateTheoryQuestion(question, current.selectedIndex, current.freeText);
        const nextAnswer: TheoryAnswerState = {
          ...current,
          status: 'checked',
          units: evaluation.units,
          attempts: current.attempts + 1,
          evaluation,
        };

        if (isTraining && state.training) {
          const nextAnswers = { ...state.training.theoryAnswers, [questionId]: nextAnswer };
          const totals = calculateTotalUnits(nextAnswers, state.training.practiceTasks);
          set({
            training: {
              ...state.training,
              theoryAnswers: nextAnswers,
              theoryUnits: totals.theoryUnits,
              practiceUnits: totals.practiceUnits,
              totalUnits: totals.totalUnits,
            },
          });
        } else {
          set({
            theoryAnswers: {
              ...state.theoryAnswers,
              [questionId]: nextAnswer,
            },
          });
        }
      },

      skipTheoryQuestion: (questionId) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const targetMap =
          isTraining && state.training ? state.training.theoryAnswers : state.theoryAnswers;
        const current = targetMap[questionId];
        if (!current) return;

        // If already checked, skipping does not erase the saved check
        if (current.status === 'checked') return;

        const nextAnswer: TheoryAnswerState = {
          ...current,
          status: 'skipped',
          units: 0,
        };

        if (isTraining && state.training) {
          set({
            training: {
              ...state.training,
              theoryAnswers: { ...state.training.theoryAnswers, [questionId]: nextAnswer },
            },
          });
        } else {
          set({
            theoryAnswers: {
              ...state.theoryAnswers,
              [questionId]: nextAnswer,
            },
          });
        }
      },

      markTheoryHintUsed: (questionId) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const targetMap =
          isTraining && state.training ? state.training.theoryAnswers : state.theoryAnswers;
        const current = targetMap[questionId];
        if (!current || current.hintUsed) return;

        const nextAnswer: TheoryAnswerState = { ...current, hintUsed: true };
        if (isTraining && state.training) {
          set({
            training: {
              ...state.training,
              theoryAnswers: { ...state.training.theoryAnswers, [questionId]: nextAnswer },
            },
          });
        } else {
          set({
            theoryAnswers: { ...state.theoryAnswers, [questionId]: nextAnswer },
          });
        }
      },

      setPracticeCode: (challengeId, code) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const targetMap =
          isTraining && state.training ? state.training.practiceTasks : state.practiceTasks;
        const current = targetMap[challengeId];
        if (!current) return;

        // If the code diverges meaningfully from lastCheckedCode, do NOT preserve stale points
        const matchesChecked =
          current.lastCheckedCode !== null && code.trim() === current.lastCheckedCode.trim();
        const dirtySinceCheck = current.lastCheckedCode !== null && !matchesChecked;

        const nextTask: PracticeTaskState = {
          ...current,
          code,
          dirtySinceCheck,
          units: dirtySinceCheck ? 0 : current.lastCheck?.units ?? 0,
          crystalEarned: dirtySinceCheck ? false : Boolean(current.lastCheck?.allPassed),
        };

        if (isTraining && state.training) {
          const nextTasks = { ...state.training.practiceTasks, [challengeId]: nextTask };
          const totals = calculateTotalUnits(state.training.theoryAnswers, nextTasks);
          const pCount = countPracticeCompleted(nextTasks);
          set({
            training: {
              ...state.training,
              practiceTasks: nextTasks,
              theoryUnits: totals.theoryUnits,
              practiceUnits: totals.practiceUnits,
              totalUnits: totals.totalUnits,
              crystalsEarned: pCount.crystals,
            },
          });
        } else {
          set({
            practiceTasks: {
              ...state.practiceTasks,
              [challengeId]: nextTask,
            },
          });
        }
      },

      recordPracticeCheck: (challengeId, outcome) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const targetMap =
          isTraining && state.training ? state.training.practiceTasks : state.practiceTasks;
        const current = targetMap[challengeId];
        if (!current) return;

        const nextTask: PracticeTaskState = {
          ...current,
          lastCheckedCode: outcome.checkedCode,
          dirtySinceCheck: current.code.trim() !== outcome.checkedCode.trim(),
          units: outcome.units,
          attempts: current.attempts + 1,
          lastCheck: outcome,
          crystalEarned: outcome.allPassed,
        };

        if (isTraining && state.training) {
          const nextTasks = { ...state.training.practiceTasks, [challengeId]: nextTask };
          const totals = calculateTotalUnits(state.training.theoryAnswers, nextTasks);
          const pCount = countPracticeCompleted(nextTasks);
          set({
            training: {
              ...state.training,
              practiceTasks: nextTasks,
              theoryUnits: totals.theoryUnits,
              practiceUnits: totals.practiceUnits,
              totalUnits: totals.totalUnits,
              crystalsEarned: pCount.crystals,
            },
          });
        } else {
          set({
            practiceTasks: {
              ...state.practiceTasks,
              [challengeId]: nextTask,
            },
          });
        }
      },

      revealPracticeHint: (challengeId) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const challenge = practiceData.challenges.find((c) => c.id === challengeId);
        const maxHints = challenge?.hints.length ?? 3;
        const targetMap =
          isTraining && state.training ? state.training.practiceTasks : state.practiceTasks;
        const current = targetMap[challengeId];
        if (!current) return;

        const nextLevel = Math.min(maxHints, current.maxHintLevel + 1);
        const nextTask: PracticeTaskState = { ...current, maxHintLevel: nextLevel };

        if (isTraining && state.training) {
          set({
            training: {
              ...state.training,
              practiceTasks: { ...state.training.practiceTasks, [challengeId]: nextTask },
            },
          });
        } else {
          set({
            practiceTasks: { ...state.practiceTasks, [challengeId]: nextTask },
          });
        }
      },

      resetPracticeCode: (challengeId) => {
        const state = get();
        const isTraining = Boolean(state.training?.active);
        if (state.status === 'finished' && !isTraining) return;

        const challenge = practiceData.challenges.find((c) => c.id === challengeId);
        const targetMap =
          isTraining && state.training ? state.training.practiceTasks : state.practiceTasks;
        const current = targetMap[challengeId];
        if (!current || !challenge) return;

        const nextTask: PracticeTaskState = {
          ...current,
          code: challenge.starterCode,
          dirtySinceCheck: current.lastCheckedCode !== null,
          units: 0,
          crystalEarned: false,
        };

        if (isTraining && state.training) {
          const nextTasks = { ...state.training.practiceTasks, [challengeId]: nextTask };
          const totals = calculateTotalUnits(state.training.theoryAnswers, nextTasks);
          const pCount = countPracticeCompleted(nextTasks);
          set({
            training: {
              ...state.training,
              practiceTasks: nextTasks,
              theoryUnits: totals.theoryUnits,
              practiceUnits: totals.practiceUnits,
              totalUnits: totals.totalUnits,
              crystalsEarned: pCount.crystals,
            },
          });
        } else {
          set({
            practiceTasks: { ...state.practiceTasks, [challengeId]: nextTask },
          });
        }
      },

      finishExam: (reason) => {
        const state = get();
        // Guarantee idempotency: immutable snapshot created exactly once
        if (state.status === 'finished' && state.finishedSnapshot) {
          return;
        }
        if (state.status === 'not_started') {
          return;
        }

        const now = Date.now();
        const startedAt = state.startedAt ?? now;
        const deadlineAt = state.deadlineAt ?? startedAt + EXAM_DURATION_MS;
        const finishedAt = reason === 'timeout' ? deadlineAt : Math.min(now, deadlineAt);
        const elapsedMs = getElapsedMs(startedAt, finishedAt);

        const frozenAnswers = cloneRecord(state.theoryAnswers);
        const frozenTasks = cloneRecord(state.practiceTasks);
        const totals = calculateTotalUnits(frozenAnswers, frozenTasks);
        const pCount = countPracticeCompleted(frozenTasks);

        const snapshot: ExamSnapshot = {
          sessionId: state.sessionId,
          participantName: state.participantName,
          startedAt,
          deadlineAt,
          finishedAt,
          finishReason: reason,
          elapsedMs,
          theoryUnits: totals.theoryUnits,
          practiceUnits: totals.practiceUnits,
          totalUnits: totals.totalUnits,
          passed: isExamPassed(totals.totalUnits),
          crystalsEarned: pCount.crystals,
          hasManualReviewItems: hasManualReviewTheoryItems(frozenAnswers),
          theoryAnswers: frozenAnswers,
          practiceTasks: frozenTasks,
        };

        set({
          status: 'finished',
          finishedAt,
          finishReason: reason,
          finishedSnapshot: snapshot,
          currentPage: 'result',
        });
      },

      checkDeadlineExpiration: () => {
        const state = get();
        if (
          state.status === 'in_progress' &&
          state.deadlineAt !== null &&
          Date.now() >= state.deadlineAt
        ) {
          get().finishExam('timeout');
          return true;
        }
        return false;
      },

      markWarningShown: (key) => {
        set((state) => ({
          warningsShown: {
            ...state.warningsShown,
            [key]: true,
          },
        }));
      },

      startTraining: () => {
        const state = get();
        if (state.status !== 'finished' || !state.finishedSnapshot) return;

        if (state.training) {
          set({
            training: { ...state.training, active: true },
            currentPage: 'map',
          });
          return;
        }

        const clonedAnswers = cloneRecord(state.finishedSnapshot.theoryAnswers);
        const clonedTasks = cloneRecord(state.finishedSnapshot.practiceTasks);
        const totals = calculateTotalUnits(clonedAnswers, clonedTasks);
        const pCount = countPracticeCompleted(clonedTasks);

        set({
          training: {
            active: true,
            theoryAnswers: clonedAnswers,
            practiceTasks: clonedTasks,
            theoryUnits: totals.theoryUnits,
            practiceUnits: totals.practiceUnits,
            totalUnits: totals.totalUnits,
            crystalsEarned: pCount.crystals,
          },
          currentPage: 'map',
        });
      },

      exitTrainingToResult: () => {
        set((state) => ({
          training: state.training ? { ...state.training, active: false } : null,
          currentPage: 'result',
        }));
      },

      resetExamForRetry: () => {
        const currentSettings = get().settings;
        set({
          ...buildInitialSessionState(),
          settings: currentSettings,
        });
      },

      updateSettings: (partial) => {
        set((state) => ({
          settings: {
            ...state.settings,
            ...partial,
          },
        }));
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      partialize: (state) => ({
        sessionId: state.sessionId,
        participantName: state.participantName,
        status: state.status,
        startedAt: state.startedAt,
        deadlineAt: state.deadlineAt,
        finishedAt: state.finishedAt,
        finishReason: state.finishReason,
        currentPage: state.currentPage,
        questionIndex: state.questionIndex,
        practiceIndex: state.practiceIndex,
        theoryAnswers: state.theoryAnswers,
        practiceTasks: state.practiceTasks,
        warningsShown: state.warningsShown,
        settings: state.settings,
        finishedSnapshot: state.finishedSnapshot,
        training: state.training,
      }),
    },
  ),
);
