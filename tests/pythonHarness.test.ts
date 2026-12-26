import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { practiceData } from '../src/data/examData';
import { PYTHON_HARNESS_CODE } from '../src/engine/pythonHarness';
import type { AstCheckResult, PracticeTestOutcome, UserRunResult } from '../src/engine/types';
import teacherKey from './fixtures/teacher_key.json';

function invokeHarnessCheck(
  code: string,
  requiredAST: string[],
  test: { label: string; stdin: string[]; expectedLines: string[]; units: number },
): { astCheck: AstCheckResult; outcome: PracticeTestOutcome } {
  const script = `
${PYTHON_HARNESS_CODE}
import sys
payload = json.loads(sys.stdin.read())
print(_check_single_test(payload['code'], json.dumps(payload['rules']), json.dumps(payload['test'])))
`;
  const raw = execFileSync('python', ['-X', 'utf8', '-c', script], {
    input: JSON.stringify({ code, rules: requiredAST, test }),
    encoding: 'utf-8',
  });
  return JSON.parse(raw.trim()) as { astCheck: AstCheckResult; outcome: PracticeTestOutcome };
}

function invokeHarnessRun(code: string, stdin: string[]): Omit<UserRunResult, 'runId'> {
  const script = `
${PYTHON_HARNESS_CODE}
import sys
payload = json.loads(sys.stdin.read())
print(_run_user_code(payload['code'], json.dumps(payload['stdin'])))
`;
  const raw = execFileSync('python', ['-X', 'utf8', '-c', script], {
    input: JSON.stringify({ code, stdin }),
    encoding: 'utf-8',
  });
  return JSON.parse(raw.trim()) as Omit<UserRunResult, 'runId'>;
}

describe('Python AST & execution harness', () => {
  it('passes 20/20 tests and all requiredAST rules for all 5 teacher reference solutions', () => {
    let totalUnits = 0;
    let totalTestsPassed = 0;

    for (const ch of practiceData.challenges) {
      const code = teacherKey.solutions[ch.id as keyof typeof teacherKey.solutions];
      for (const tc of ch.tests) {
        const res = invokeHarnessCheck(code, ch.requiredAST, tc);
        expect(res.astCheck.passed, `${ch.id} AST failed: ${res.astCheck.missingRules}`).toBe(true);
        expect(res.outcome.passed, `${ch.id} / ${tc.label} failed`).toBe(true);
        totalUnits += res.outcome.unitsEarned;
        totalTestsPassed += 1;
      }
    }

    expect(totalTestsPassed).toBe(20);
    expect(totalUnits).toBe(40);
  });

  it('accepts equivalent solutions using f-strings and input prompts without leaking prompt into test stdout', () => {
    const p02 = practiceData.challenges.find((c) => c.id === 'P02')!;
    const studentCode = [
      'hero = input("Как тебя зовут? ")',
      'years = int(input("Сколько тебе лет? "))',
      'years += 1',
      'print(f"Привет, {hero}!")',
      'print(f"Через год: {years}")',
    ].join('\n');

    for (const tc of p02.tests) {
      const res = invokeHarnessCheck(studentCode, p02.requiredAST, tc);
      expect(res.astCheck.passed).toBe(true);
      expect(res.outcome.passed).toBe(true);
      expect(res.outcome.unitsEarned).toBe(2);
    }
  });

  it('rejects hardcoded single-output shortcuts and awards 0 units when AST requirements are missing', () => {
    const p03 = practiceData.challenges.find((c) => c.id === 'P03')!;
    const cheatCode = 'print("Зелье куплено")';
    const res = invokeHarnessCheck(cheatCode, p03.requiredAST, p03.tests[0]);
    expect(res.astCheck.passed).toBe(false);
    expect(res.outcome.passed).toBe(true); // output happened to match test 1
    expect(res.outcome.unitsEarned).toBe(0); // ZERO units because AST requirements failed!
  });

  it('rejects flat if/elif solution for P05 when nested if is required', () => {
    const p05 = practiceData.challenges.find((c) => c.id === 'P05')!;
    const flatCode = [
      'health = int(input())',
      'key = input()',
      'if health < 50:',
      '    print("Нужно восстановить здоровье")',
      'elif key == "да":',
      '    print("Проход открыт")',
      'else:',
      '    print("Нужен ключ")',
    ].join('\n');

    const res = invokeHarnessCheck(flatCode, p05.requiredAST, p05.tests[0]);
    expect(res.astCheck.passed).toBe(false);
    expect(res.astCheck.missingRules).toContain('nested If inside outer body with nonempty else');
    expect(res.outcome.unitsEarned).toBe(0);
  });

  it('blocks imports, attributes, and dangerous builtins in sandbox with friendly Russian errors', () => {
    const p01 = practiceData.challenges[0];
    const imp = invokeHarnessRun('import os\nprint(1)', []);
    expect(imp.status).toBe('error');
    expect(imp.friendlyError).toContain('import');

    const attr = invokeHarnessRun('x = "".__class__', []);
    expect(attr.status).toBe('error');

    const ev = invokeHarnessCheck('eval("1+1")', p01.requiredAST, p01.tests[0]);
    expect(ev.astCheck.sandboxError).toBeTruthy();
  });

  it('produces friendly Russian errors for SyntaxError, IndentationError, ValueError, and supports interactive input', () => {
    const syn = invokeHarnessRun('if True\n    print(1)', []);
    expect(syn.status).toBe('error');
    expect(syn.friendlyError).toContain('двоеточие');

    const ind = invokeHarnessRun('if True:\nprint(1)', []);
    expect(ind.status).toBe('error');
    expect(ind.friendlyError).toContain('отступ');

    const val = invokeHarnessRun('x = int(input())', ['привет']);
    expect(val.status).toBe('error');
    expect(val.friendlyError).toContain('число');

    const need = invokeHarnessRun('name = input("Имя: ")\nprint("Привет,", name)', []);
    expect(need.status).toBe('need-input');
    expect(need.prompt).toBe('Имя: ');

    const done = invokeHarnessRun('name = input("Имя: ")\nprint("Привет,", name)', ['Алихан']);
    expect(done.status).toBe('ok');
    expect(done.stdout).toContain('Привет, Алихан');
  });
});
