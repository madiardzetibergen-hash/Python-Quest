import { PYTHON_HARNESS_CODE } from './pythonHarness';
import type { AstCheckResult, PracticeTestCase, PracticeTestOutcome } from './types';

interface PyodideInstance {
  runPython: (code: string) => unknown;
  globals: {
    set: (name: string, value: unknown) => void;
    get: (name: string) => unknown;
  };
}

interface PyodideModule {
  loadPyodide: (options: { indexURL: string }) => Promise<PyodideInstance>;
}

export type WorkerInboundMessage =
  | { type: 'init'; pyodideBaseUrl: string }
  | { type: 'run'; runId: string; code: string; stdin: string[] }
  | {
      type: 'check-test';
      runId: string;
      code: string;
      requiredAST: string[];
      test: PracticeTestCase;
    };

export type WorkerOutboundMessage =
  | { type: 'ready' }
  | { type: 'init-error'; message: string }
  | {
      type: 'run-result';
      runId: string;
      status: 'ok' | 'need-input' | 'error';
      stdout: string;
      stderr: string;
      prompt?: string;
      friendlyError?: string;
      traceback?: string;
      lineNumber?: number;
    }
  | {
      type: 'check-test-result';
      runId: string;
      astCheck: AstCheckResult;
      outcome: PracticeTestOutcome;
    }
  | {
      type: 'worker-error';
      runId: string;
      message: string;
    };

let pyodide: PyodideInstance | null = null;
let harnessLoaded = false;

async function initializePyodide(pyodideBaseUrl: string): Promise<void> {
  if (pyodide && harnessLoaded) {
    self.postMessage({ type: 'ready' } satisfies WorkerOutboundMessage);
    return;
  }

  const normalizedBase = pyodideBaseUrl.endsWith('/') ? pyodideBaseUrl : `${pyodideBaseUrl}/`;
  const moduleUrl = `${normalizedBase}pyodide.mjs`;
  const pyodideMod = (await import(/* @vite-ignore */ moduleUrl)) as PyodideModule;

  pyodide = await pyodideMod.loadPyodide({
    indexURL: normalizedBase,
  });

  pyodide.runPython(PYTHON_HARNESS_CODE);
  harnessLoaded = true;
  self.postMessage({ type: 'ready' } satisfies WorkerOutboundMessage);
}

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      await initializePyodide(msg.pyodideBaseUrl);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить локальный Python-движок (Pyodide).';
      self.postMessage({ type: 'init-error', message } satisfies WorkerOutboundMessage);
    }
    return;
  }

  if (!pyodide || !harnessLoaded) {
    self.postMessage({
      type: 'worker-error',
      runId: msg.runId,
      message: 'Python-движок ещё загружается. Подожди немного и попробуй снова.',
    } satisfies WorkerOutboundMessage);
    return;
  }

  if (msg.type === 'run') {
    try {
      pyodide.globals.set('_pq_code', msg.code);
      pyodide.globals.set('_pq_stdin', JSON.stringify(msg.stdin));
      const rawJson = String(pyodide.runPython('_run_user_code(_pq_code, _pq_stdin)'));
      const parsed = JSON.parse(rawJson) as {
        status: 'ok' | 'need-input' | 'error';
        stdout: string;
        stderr: string;
        prompt?: string;
        friendlyError?: string;
        traceback?: string;
        lineNumber?: number;
      };
      self.postMessage({
        type: 'run-result',
        runId: msg.runId,
        ...parsed,
      } satisfies WorkerOutboundMessage);
    } catch (err) {
      self.postMessage({
        type: 'worker-error',
        runId: msg.runId,
        message: err instanceof Error ? err.message : 'Неизвестная ошибка запуска Python.',
      } satisfies WorkerOutboundMessage);
    }
    return;
  }

  if (msg.type === 'check-test') {
    try {
      pyodide.globals.set('_pq_code', msg.code);
      pyodide.globals.set('_pq_rules', JSON.stringify(msg.requiredAST));
      pyodide.globals.set('_pq_test', JSON.stringify(msg.test));
      const rawJson = String(
        pyodide.runPython('_check_single_test(_pq_code, _pq_rules, _pq_test)'),
      );
      const parsed = JSON.parse(rawJson) as {
        astCheck: AstCheckResult;
        outcome: PracticeTestOutcome;
      };
      self.postMessage({
        type: 'check-test-result',
        runId: msg.runId,
        astCheck: parsed.astCheck,
        outcome: parsed.outcome,
      } satisfies WorkerOutboundMessage);
    } catch (err) {
      self.postMessage({
        type: 'worker-error',
        runId: msg.runId,
        message: err instanceof Error ? err.message : 'Ошибка проверки теста Python.',
      } satisfies WorkerOutboundMessage);
    }
  }
};
