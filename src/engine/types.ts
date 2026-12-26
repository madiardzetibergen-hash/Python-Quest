export type PageId = 'welcome' | 'tutorial' | 'map' | 'theory' | 'practice' | 'result';

export type HeroAvatar = 'hero-boy' | 'hero-girl';

export type ExamStatus = 'not_started' | 'in_progress' | 'finished';

export type FinishReason = 'manual' | 'timeout' | null;

export interface TheoryCriterion {
  description: string;
  units: number;
  keywordGroups: string[][];
}

export interface TheoryChoiceQuestion {
  id: string;
  type: 'choice';
  prompt: string;
  options: string[];
  correctIndex: number;
  maxUnits: number;
  explanation: string;
  hint: string;
  code?: string;
}

export interface TheoryFreeQuestion {
  id: string;
  type: 'free';
  prompt: string;
  maxUnits: number;
  criteria: TheoryCriterion[];
  acceptedExamples: string[];
  hint: string;
  manualReviewIfAmbiguous?: boolean;
  code?: string;
}

export type TheoryQuestion = TheoryChoiceQuestion | TheoryFreeQuestion;

export interface TheoryDataset {
  language: string;
  maxUnits: number;
  unitsPerPoint: number;
  questions: TheoryQuestion[];
  note?: string;
}

export interface PracticeTestCase {
  label: string;
  stdin: string[];
  expectedLines: string[];
  units: number;
}

export type LocationKey = 'camp' | 'gate' | 'merchant' | 'portals' | 'dragon' | 'victory';

export type SceneEventKey =
  | 'unlock-chest'
  | 'open-gate'
  | 'buy-potion'
  | 'activate-portal'
  | 'dragon-allows-passage';

export interface PracticeChallenge {
  id: string;
  title: string;
  location: LocationKey;
  sceneEvent: SceneEventKey;
  story: string;
  instructions: string[];
  exampleInput: string[];
  exampleOutput: string[];
  starterCode: string;
  requiredAST: string[];
  hints: string[];
  tests: PracticeTestCase[];
  maxUnits: number;
}

export interface PracticeDataset {
  language: string;
  maxUnits: number;
  unitsPerPoint: number;
  challenges: PracticeChallenge[];
  note?: string;
}

export type TheoryAttemptStatus = 'unanswered' | 'skipped' | 'checked';

export interface TheoryEvaluationResult {
  units: number;
  maxUnits: number;
  isCorrect: boolean;
  isPartial: boolean;
  feedback: string;
  matchedCriteria: string[];
  missedCriteria: string[];
  needsManualReview: boolean;
  isPreliminary: boolean;
}

export interface TheoryAnswerState {
  questionId: string;
  status: TheoryAttemptStatus;
  selectedIndex: number | null;
  freeText: string;
  units: number;
  attempts: number;
  hintUsed: boolean;
  evaluation: TheoryEvaluationResult | null;
}

export interface AstCheckResult {
  passed: boolean;
  missingRules: string[];
  friendlyMessages: string[];
  sandboxError?: string;
}

export interface PracticeTestOutcome {
  label: string;
  stdin: string[];
  expectedLines: string[];
  actualLines: string[];
  passed: boolean;
  unitsEarned: number;
  error?: string;
  friendlyError?: string;
  traceback?: string;
  timedOut?: boolean;
}

export interface PracticeCheckOutcome {
  astCheck: AstCheckResult;
  tests: PracticeTestOutcome[];
  passedCount: number;
  totalCount: number;
  units: number;
  allPassed: boolean;
  checkedAt: number;
  checkedCode: string;
}

export interface PracticeTaskState {
  challengeId: string;
  code: string;
  lastCheckedCode: string | null;
  dirtySinceCheck: boolean;
  units: number;
  attempts: number;
  maxHintLevel: number; // 0 = none, 1..3
  lastCheck: PracticeCheckOutcome | null;
  crystalEarned: boolean;
}

export interface UserRunResult {
  runId: string;
  status: 'ok' | 'need-input' | 'error' | 'timeout';
  stdout: string;
  stderr: string;
  prompt?: string;
  friendlyError?: string;
  traceback?: string;
  lineNumber?: number;
}

export interface ExamSettings {
  soundEnabled: boolean; // default false
  reducedMotion: boolean;
  avatar: HeroAvatar;
}

export interface ExamSnapshot {
  sessionId: string;
  participantName: string;
  startedAt: number;
  deadlineAt: number;
  finishedAt: number;
  finishReason: FinishReason;
  elapsedMs: number;
  theoryUnits: number;
  practiceUnits: number;
  totalUnits: number;
  passed: boolean;
  crystalsEarned: string[];
  hasManualReviewItems: boolean;
  theoryAnswers: Record<string, TheoryAnswerState>;
  practiceTasks: Record<string, PracticeTaskState>;
}

export interface TrainingState {
  active: boolean;
  theoryAnswers: Record<string, TheoryAnswerState>;
  practiceTasks: Record<string, PracticeTaskState>;
  theoryUnits: number;
  practiceUnits: number;
  totalUnits: number;
  crystalsEarned: string[];
}

export type PyodideRuntimeStatus = 'idle' | 'loading' | 'ready' | 'error';
