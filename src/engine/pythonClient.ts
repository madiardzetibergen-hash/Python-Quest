import type {
  AstCheckResult,
  PracticeChallenge,
  PracticeCheckOutcome,
  PracticeTestCase,
  PracticeTestOutcome,
  PyodideRuntimeStatus,
  UserRunResult,
} from './types';
import type { WorkerInboundMessage, WorkerOutboundMessage } from './python.worker';

const TEST_TIMEOUT_MS = 3000;
const USER_RUN_TIMEOUT_MS = 4000;

type StatusListener = (status: PyodideRuntimeStatus, errorMessage: string | null) => void;

class PythonRunnerClient {
  private worker: Worker | null = null;
  private status: PyodideRuntimeStatus = 'idle';
  private errorMessage: string | null = null;
  private initPromise: Promise<void> | null = null;
  private listeners = new Set<StatusListener>();
  private runCounter = 0;

  private pendingResolve: ((msg: WorkerOutboundMessage) => void) | null = null;
  private pendingRunId: string | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  private getPyodideBaseUrl(): string {
    const base = import.meta.env.BASE_URL || '/';
    return new URL(`${base}pyodide/`, window.location.href).href;
  }

  private setStatus(next: PyodideRuntimeStatus, error: string | null = null) {
    this.status = next;
    this.errorMessage = error;
    for (const listener of this.listeners) {
      listener(next, error);
    }
  }

  public getStatus(): { status: PyodideRuntimeStatus; errorMessage: string | null } {
    return { status: this.status, errorMessage: this.errorMessage };
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.status, this.errorMessage);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private nextRunId(prefix: string): string {
    this.runCounter += 1;
    return `${prefix}-${Date.now()}-${this.runCounter}`;
  }

  private clearPending() {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.pendingResolve = null;
    this.pendingRunId = null;
  }

  private terminateWorker() {
    this.clearPending();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;
    this.setStatus('idle', null);
  }

  public async ensureReady(): Promise<void> {
    if (this.status === 'ready' && this.worker) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.setStatus('loading', null);

    this.initPromise = new Promise<void>((resolve, reject) => {
      try {
        const worker = new Worker(new URL('./python.worker.ts', import.meta.url), {
          type: 'module',
        });
        this.worker = worker;

        const handleMessage = (event: MessageEvent<WorkerOutboundMessage>) => {
          const msg = event.data;

          if (msg.type === 'ready') {
            this.setStatus('ready', null);
            resolve();
            return;
          }

          if (msg.type === 'init-error') {
            this.setStatus('error', msg.message);
            this.initPromise = null;
            reject(new Error(msg.message));
            return;
          }

          // Ignore stale messages from earlier cancelled/timed-out runs
          if (
            'runId' in msg &&
            this.pendingRunId &&
            msg.runId === this.pendingRunId &&
            this.pendingResolve
          ) {
            const cb = this.pendingResolve;
            this.clearPending();
            cb(msg);
          }
        };

        worker.onmessage = handleMessage;
        worker.onerror = (ev) => {
          const errText = ev.message || 'Ошибка инициализации Python Web Worker.';
          if (this.status !== 'ready') {
            this.setStatus('error', errText);
            this.initPromise = null;
            reject(new Error(errText));
          } else if (this.pendingResolve && this.pendingRunId) {
            const runId = this.pendingRunId;
            const cb = this.pendingResolve;
            this.clearPending();
            cb({ type: 'worker-error', runId, message: errText });
          }
        };

        worker.postMessage({
          type: 'init',
          pyodideBaseUrl: this.getPyodideBaseUrl(),
        } satisfies WorkerInboundMessage);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Не удалось создать Web Worker для Python.';
        this.setStatus('error', message);
        this.initPromise = null;
        reject(new Error(message));
      }
    });

    return this.initPromise;
  }

  public async retryInit(): Promise<void> {
    this.terminateWorker();
    return this.ensureReady();
  }

  private sendWithTimeout(
    payload: WorkerInboundMessage & { runId: string },
    timeoutMs: number,
  ): Promise<WorkerOutboundMessage | 'TIMEOUT'> {
    return new Promise((resolve) => {
      if (!this.worker) {
        resolve({
          type: 'worker-error',
          runId: payload.runId,
          message: 'Python-движок не готов.',
        });
        return;
      }

      this.clearPending();
      this.pendingRunId = payload.runId;
      this.pendingResolve = (msg) => resolve(msg);

      this.pendingTimer = setTimeout(() => {
        // Hard kill hung worker and recreate cleanly
        this.terminateWorker();
        void this.ensureReady().catch(() => undefined);
        resolve('TIMEOUT');
      }, timeoutMs);

      this.worker.postMessage(payload);
    });
  }

  public async runUserCode(code: string, stdin: string[]): Promise<UserRunResult> {
    const runId = this.nextRunId('run');
    try {
      await this.ensureReady();
    } catch (err) {
      return {
        runId,
        status: 'error',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Ошибка загрузки Python',
        friendlyError: 'Python-движок не загрузился. Попробуй повторить загрузку.',
      };
    }

    const res = await this.sendWithTimeout(
      { type: 'run', runId, code, stdin },
      USER_RUN_TIMEOUT_MS,
    );

    if (res === 'TIMEOUT') {
      return {
        runId,
        status: 'timeout',
        stdout: '',
        stderr: 'TimeoutError: программа выполнялась дольше 4 секунд.',
        friendlyError: 'Код выполняется слишком долго; попробуй ещё раз.',
      };
    }

    if (res.type === 'run-result') {
      return {
        runId,
        status: res.status,
        stdout: res.stdout,
        stderr: res.stderr,
        prompt: res.prompt,
        friendlyError: res.friendlyError,
        traceback: res.traceback,
        lineNumber: res.lineNumber,
      };
    }

    const message = res.type === 'worker-error' ? res.message : 'Неожиданный ответ воркера.';
    return {
      runId,
      status: 'error',
      stdout: '',
      stderr: message,
      friendlyError: message,
    };
  }

  private async runSingleTest(
    code: string,
    requiredAST: string[],
    test: PracticeTestCase,
  ): Promise<{ astCheck: AstCheckResult; outcome: PracticeTestOutcome }> {
    const runId = this.nextRunId('test');
    await this.ensureReady();

    const res = await this.sendWithTimeout(
      { type: 'check-test', runId, code, requiredAST, test },
      TEST_TIMEOUT_MS,
    );

    if (res === 'TIMEOUT') {
      return {
        astCheck: {
          passed: true,
          missingRules: [],
          friendlyMessages: [],
        },
        outcome: {
          label: test.label,
          stdin: test.stdin,
          expectedLines: test.expectedLines,
          actualLines: [],
          passed: false,
          unitsEarned: 0,
          error: 'TimeoutError: тест превысил лимит времени (3 сек).',
          friendlyError: 'Код выполняется слишком долго; попробуй ещё раз.',
          timedOut: true,
        },
      };
    }

    if (res.type === 'check-test-result') {
      return { astCheck: res.astCheck, outcome: res.outcome };
    }

    const message = res.type === 'worker-error' ? res.message : 'Ошибка проверки теста.';
    return {
      astCheck: {
        passed: false,
        missingRules: [],
        friendlyMessages: [message],
        sandboxError: message,
      },
      outcome: {
        label: test.label,
        stdin: test.stdin,
        expectedLines: test.expectedLines,
        actualLines: [],
        passed: false,
        unitsEarned: 0,
        error: message,
        friendlyError: message,
      },
    };
  }

  public async checkChallenge(
    challenge: PracticeChallenge,
    code: string,
  ): Promise<PracticeCheckOutcome> {
    await this.ensureReady();

    const outcomes: PracticeTestOutcome[] = [];
    let finalAstCheck: AstCheckResult = {
      passed: true,
      missingRules: [],
      friendlyMessages: [],
    };

    for (const test of challenge.tests) {
      const { astCheck, outcome } = await this.runSingleTest(code, challenge.requiredAST, test);
      finalAstCheck = astCheck;
      outcomes.push(outcome);

      // If sandbox/syntax failed or timed out, wait briefly for worker recovery on next test
      if (astCheck.sandboxError) {
        // Fill remaining tests with the same syntax/sandbox feedback without re-running unnecessarily
        const remaining = challenge.tests.slice(outcomes.length);
        for (const rem of remaining) {
          outcomes.push({
            label: rem.label,
            stdin: rem.stdin,
            expectedLines: rem.expectedLines,
            actualLines: [],
            passed: false,
            unitsEarned: 0,
            error: outcome.error,
            friendlyError: outcome.friendlyError,
            traceback: outcome.traceback,
          });
        }
        break;
      }

      if (outcome.timedOut) {
        // Fill remaining tests as timed out to avoid stalling student 4 × 3s = 12s
        const remaining = challenge.tests.slice(outcomes.length);
        for (const rem of remaining) {
          outcomes.push({
            label: rem.label,
            stdin: rem.stdin,
            expectedLines: rem.expectedLines,
            actualLines: [],
            passed: false,
            unitsEarned: 0,
            error: 'Прервано из-за зависания программы.',
            friendlyError: 'Код выполняется слишком долго; попробуй ещё раз.',
            timedOut: true,
          });
        }
        break;
      }
    }

    const passedCount = outcomes.filter((o) => o.passed).length;
    const units = finalAstCheck.passed
      ? outcomes.reduce((acc, o) => acc + (o.passed ? o.unitsEarned : 0), 0)
      : 0;
    const allPassed = finalAstCheck.passed && passedCount === challenge.tests.length;

    return {
      astCheck: finalAstCheck,
      tests: outcomes,
      passedCount,
      totalCount: challenge.tests.length,
      units,
      allPassed,
      checkedAt: Date.now(),
      checkedCode: code,
    };
  }
}

export const pythonClient = new PythonRunnerClient();
