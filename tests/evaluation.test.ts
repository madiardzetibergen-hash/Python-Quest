import { describe, expect, it } from 'vitest';
import { theoryData } from '../src/data/examData';
import { evaluateTheoryQuestion } from '../src/engine/evaluation';
import teacherKey from './fixtures/teacher_key.json';

describe('theory evaluation', () => {
  it('scores all 6 multiple-choice questions accurately against teacher key', () => {
    for (const q of theoryData.questions) {
      if (q.type !== 'choice') continue;
      const expectedText =
        teacherKey.multipleChoice[q.id as keyof typeof teacherKey.multipleChoice];
      const correctIdx = q.options.indexOf(expectedText);
      expect(correctIdx).toBe(q.correctIndex);

      const good = evaluateTheoryQuestion(q, correctIdx, '');
      expect(good.units).toBe(8);
      expect(good.isCorrect).toBe(true);
      expect(good.needsManualReview).toBe(false);

      const wrongIdx = (correctIdx + 1) % q.options.length;
      const bad = evaluateTheoryQuestion(q, wrongIdx, '');
      expect(bad.units).toBe(0);
      expect(bad.isCorrect).toBe(false);
    }
  });

  it('scores all 4 free-response reference examples at full 8 units', () => {
    for (const q of theoryData.questions) {
      if (q.type !== 'free') continue;
      const examples =
        teacherKey.freeResponseExamples[q.id as keyof typeof teacherKey.freeResponseExamples];
      expect(examples.length).toBeGreaterThan(0);

      for (const sample of examples) {
        const res = evaluateTheoryQuestion(q, null, sample);
        expect(res.units).toBe(8);
        expect(res.isCorrect).toBe(true);
        expect(res.isPreliminary).toBe(true);
      }
    }
  });

  it('awards partial 4 units and marks manual review when only one criterion is met', () => {
    const q2 = theoryData.questions.find((q) => q.id === 'T02')!;
    const res = evaluateTheoryQuestion(q2, null, 'Переменная хранит данные.');
    expect(res.units).toBe(4);
    expect(res.isPartial).toBe(true);
    expect(res.needsManualReview).toBe(true);
  });

  it('detects swapped print/input contradiction in T07 and flags for teacher review', () => {
    const q7 = theoryData.questions.find((q) => q.id === 'T07')!;
    const res = evaluateTheoryQuestion(
      q7,
      null,
      'print запрашивает ввод пользователя, а input выводит на экран',
    );
    expect(res.units).toBe(0);
    expect(res.needsManualReview).toBe(true);
  });

  it('does not auto-award points on negated answers and flags manual review', () => {
    const q2 = theoryData.questions.find((q) => q.id === 'T02')!;
    const res = evaluateTheoryQuestion(
      q2,
      null,
      'Переменная не хранит значения и её нельзя менять',
    );
    expect(res.units).toBe(0);
    expect(res.needsManualReview).toBe(true);
  });

  it('flags ambiguous substantive phrasing for teacher review', () => {
    const q1 = theoryData.questions.find((q) => q.id === 'T01')!;
    const res = evaluateTheoryQuestion(
      q1,
      null,
      'Это магия, с помощью которой игры оживают на экране',
    );
    expect(res.units).toBe(0);
    expect(res.needsManualReview).toBe(true);
  });

  it('treats empty or explicit "не знаю" as 0 without manual review', () => {
    const q1 = theoryData.questions.find((q) => q.id === 'T01')!;
    expect(evaluateTheoryQuestion(q1, null, '').units).toBe(0);
    const idk = evaluateTheoryQuestion(q1, null, 'не знаю');
    expect(idk.units).toBe(0);
    expect(idk.needsManualReview).toBe(false);
  });
});
