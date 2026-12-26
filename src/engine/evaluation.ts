import type {
  TheoryChoiceQuestion,
  TheoryEvaluationResult,
  TheoryFreeQuestion,
  TheoryQuestion,
} from './types';

/**
 * Normalizes Russian/English student text: lowercase, ё -> е, strips punctuation, collapses spaces.
 */
export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/['"`«»()[\]{}:;.,!?—–\-/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const GLOBAL_REFUSAL_PATTERNS = [
  /^не\s+знаю$/,
  /^хз$/,
  /^не\s+помню$/,
  /^пропуск$/,
  /^без\s+понятия$/,
  /^ничего$/,
  /^нет\s+ответа$/,
];

/**
 * Checks whether a specific stem occurs immediately after a negation word ("не ", "нельзя ", "никогда не ")
 * within a small window, e.g. "переменная не хранит данные".
 */
function isStemNegated(normalized: string, stem: string): boolean {
  const words = normalized.split(' ');
  for (let i = 0; i < words.length; i += 1) {
    if (words[i].includes(stem)) {
      const prev1 = i >= 1 ? words[i - 1] : '';
      const prev2 = i >= 2 ? words[i - 2] : '';
      // Allow positive Russian phrasing like "не меньше 50" (used in T10)
      if (stem === '50' && prev1 === 'меньше') {
        continue;
      }
      if (prev1 === 'не' || prev1 === 'нельзя' || prev1 === 'нет' || prev2 === 'не') {
        // Ignore "не только"
        if (words[i] === 'только') continue;
        return true;
      }
    }
  }
  return false;
}

/**
 * Specific semantic swap/contradiction checks so blatantly inverted answers
 * don't accidentally score points via naive substring co-occurrence.
 */
function detectContradiction(questionId: string, normalized: string): boolean {
  if (questionId === 'T07') {
    // Check if student swapped print and input meanings
    const printIdx = Math.min(
      normalized.includes('print') ? normalized.indexOf('print') : Infinity,
      normalized.includes('принт') ? normalized.indexOf('принт') : Infinity,
    );
    const inputIdx = Math.min(
      normalized.includes('input') ? normalized.indexOf('input') : Infinity,
      normalized.includes('инпут') ? normalized.indexOf('инпут') : Infinity,
    );

    if (Number.isFinite(printIdx) && Number.isFinite(inputIdx)) {
      // Split roughly around whichever appears second to check local clauses
      const firstIsPrint = printIdx < inputIdx;
      const firstClause = firstIsPrint
        ? normalized.slice(printIdx, inputIdx)
        : normalized.slice(inputIdx, printIdx);
      const secondClause = firstIsPrint
        ? normalized.slice(inputIdx)
        : normalized.slice(printIdx);

      const printClause = firstIsPrint ? firstClause : secondClause;
      const inputClause = firstIsPrint ? secondClause : firstClause;

      const printWrong =
        (printClause.includes('ввод') || printClause.includes('спраш') || printClause.includes('запраш')) &&
        !printClause.includes('вывод') &&
        !printClause.includes('показ') &&
        !printClause.includes('печат');
      const inputWrong =
        (inputClause.includes('вывод') || inputClause.includes('печат')) &&
        !inputClause.includes('ввод') &&
        !inputClause.includes('спраш') &&
        !inputClause.includes('получ');

      if (printWrong || inputWrong) {
        return true;
      }
    }

    if (normalized.includes('одинаков') || normalized.includes('ничем не отлич')) {
      return true;
    }
  }

  if (questionId === 'T10') {
    if (
      normalized.includes('всегда') ||
      normalized.includes('сначала ключ') ||
      normalized.includes('даже если здоров') ||
      normalized.includes('независимо')
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Russian morphological stem synonyms for keywordGroups from theory.json so natural
 * student inflections (e.g. "пишем код", "спрашивает", "вложенное условие", "внешнее верно")
 * are recognized fairly without altering theory.json.
 */
const STEM_SYNONYMS: Record<string, string[]> = {
  писать: ['пис', 'пиш', 'напис'],
  создавать: ['созда', 'пиш', 'дела'],
  хран: ['хран', 'содерж', 'запис', 'леж', 'именован'],
  имя: ['имя', 'имен', 'назван'],
  запраш: ['запраш', 'спраш', 'просит', 'чита'],
  перв: ['перв', 'внешн'],
  внешн: ['внешн', 'перв'],
  выполн: ['выполн', 'верн', 'истин', 'сработ', 'подход'],
  внутрен: ['внутрен', 'вложен', 'втор'],
  услов: ['услов', 'провер'],
};

function stemMatches(text: string, stem: string): string | null {
  const candidates = STEM_SYNONYMS[stem] ?? [stem];
  for (const cand of candidates) {
    if (text.includes(cand)) {
      return cand;
    }
  }
  return null;
}

/**
 * Checks if a single criterion matches cleanly without local negation.
 */
function matchCriterion(
  normalized: string,
  keywordGroups: string[][],
  questionId: string,
): { matched: boolean; negatedHit: boolean } {
  let negatedHit = false;

  // Special clause-aware matching for T07 so "print выводит, input вводит" checks the right clause
  let searchSpace = normalized;
  if (questionId === 'T07') {
    const isPrintCriterion = keywordGroups.some((g) => g.includes('print') || g.includes('принт'));
    const printPos = Math.min(
      normalized.includes('print') ? normalized.indexOf('print') : Infinity,
      normalized.includes('принт') ? normalized.indexOf('принт') : Infinity,
    );
    const inputPos = Math.min(
      normalized.includes('input') ? normalized.indexOf('input') : Infinity,
      normalized.includes('инпут') ? normalized.indexOf('инпут') : Infinity,
    );
    if (Number.isFinite(printPos) && Number.isFinite(inputPos)) {
      if (isPrintCriterion) {
        searchSpace = printPos < inputPos ? normalized.slice(printPos, inputPos) : normalized.slice(printPos);
      } else {
        searchSpace = inputPos < printPos ? normalized.slice(inputPos, printPos) : normalized.slice(inputPos);
      }
    }
  }

  for (const group of keywordGroups) {
    const matchedStems: string[] = [];
    let allPresent = true;
    for (const stem of group) {
      const hit = stemMatches(searchSpace, stem);
      if (!hit) {
        allPresent = false;
        break;
      }
      matchedStems.push(hit);
    }
    if (!allPresent) continue;

    const anyNegated = matchedStems.some((hit) => isStemNegated(searchSpace, hit));
    if (anyNegated) {
      negatedHit = true;
      continue;
    }
    return { matched: true, negatedHit: false };
  }

  return { matched: false, negatedHit };
}

export function evaluateChoiceQuestion(
  question: TheoryChoiceQuestion,
  selectedIndex: number | null,
): TheoryEvaluationResult {
  if (selectedIndex === null || selectedIndex < 0 || selectedIndex >= question.options.length) {
    return {
      units: 0,
      maxUnits: question.maxUnits,
      isCorrect: false,
      isPartial: false,
      feedback: 'Выбери один из вариантов ответа, чтобы проверить себя.',
      matchedCriteria: [],
      missedCriteria: [],
      needsManualReview: false,
      isPreliminary: false,
    };
  }

  const isCorrect = selectedIndex === question.correctIndex;
  return {
    units: isCorrect ? question.maxUnits : 0,
    maxUnits: question.maxUnits,
    isCorrect,
    isPartial: false,
    feedback: isCorrect
      ? `Отлично! ${question.explanation}`
      : `Пока не совсем так. Попробуй подумать ещё раз — можно нажать «Подсказка» и изменить ответ!`,
    matchedCriteria: isCorrect ? ['Верный вариант'] : [],
    missedCriteria: isCorrect ? [] : ['Выбран другой вариант'],
    needsManualReview: false,
    isPreliminary: false,
  };
}

export function evaluateFreeQuestion(
  question: TheoryFreeQuestion,
  rawText: string,
): TheoryEvaluationResult {
  const trimmed = rawText.trim();
  const normalized = normalizeText(trimmed);

  if (!normalized) {
    return {
      units: 0,
      maxUnits: question.maxUnits,
      isCorrect: false,
      isPartial: false,
      feedback: 'Напиши короткий ответ своими словами, чтобы мы могли его проверить.',
      matchedCriteria: [],
      missedCriteria: question.criteria.map((c) => c.description),
      needsManualReview: false,
      isPreliminary: true,
    };
  }

  if (GLOBAL_REFUSAL_PATTERNS.some((re) => re.test(normalized))) {
    return {
      units: 0,
      maxUnits: question.maxUnits,
      isCorrect: false,
      isPartial: false,
      feedback: 'Ничего страшного! Посмотри подсказку и попробуй объяснить идею своими словами.',
      matchedCriteria: [],
      missedCriteria: question.criteria.map((c) => c.description),
      needsManualReview: false,
      isPreliminary: true,
    };
  }

  const contradiction = detectContradiction(question.id, normalized);
  const matchedCriteria: string[] = [];
  const missedCriteria: string[] = [];
  let units = 0;
  let hadNegation = false;

  if (!contradiction) {
    for (const criterion of question.criteria) {
      const res = matchCriterion(normalized, criterion.keywordGroups, question.id);
      if (res.negatedHit) {
        hadNegation = true;
      }
      if (res.matched) {
        units += criterion.units;
        matchedCriteria.push(criterion.description);
      } else {
        missedCriteria.push(criterion.description);
      }
    }
  } else {
    for (const criterion of question.criteria) {
      missedCriteria.push(criterion.description);
    }
  }

  units = Math.min(question.maxUnits, units);
  const wordCount = normalized.split(' ').filter(Boolean).length;
  const isSubstantiveText = trimmed.length >= 12 && wordCount >= 2;

  // Transparent manual review trigger:
  // Flag for teacher whenever text is contradictory, negated, partial, or substantive text scored 0.
  const needsManualReview = Boolean(
    question.manualReviewIfAmbiguous &&
      (contradiction ||
        hadNegation ||
        (units > 0 && units < question.maxUnits) ||
        (units === 0 && isSubstantiveText)),
  );

  let feedback: string;
  if (contradiction || hadNegation) {
    feedback =
      'В ответе есть спорная или обратная формулировка — мы отметили его для проверки преподавателем. Ты можешь уточнить ответ прямо сейчас и проверить снова!';
  } else if (units >= question.maxUnits) {
    feedback =
      'Супер! Предварительная проверка увидела обе главные мысли. Ответ сохранён в отчёте.';
  } else if (units > 0) {
    feedback =
      'Хорошее начало! Часть идеи уже есть (предварительно +0,4 балла). Попробуй дополнить ответ для полного балла — мы также отметим его для преподавателя.';
  } else if (isSubstantiveText) {
    feedback =
      'Автопроверка не смогла точно распознать формулировку, поэтому ответ отмечен «На проверку преподавателя». Можешь уточнить ответ с помощью подсказки или перейти дальше.';
  } else {
    feedback =
      'Ответ слишком короткий. Попробуй написать 1–2 понятных предложения — подсказка поможет!';
  }

  return {
    units,
    maxUnits: question.maxUnits,
    isCorrect: units >= question.maxUnits,
    isPartial: units > 0 && units < question.maxUnits,
    feedback,
    matchedCriteria,
    missedCriteria,
    needsManualReview,
    isPreliminary: true,
  };
}

export function evaluateTheoryQuestion(
  question: TheoryQuestion,
  selectedIndex: number | null,
  freeText: string,
): TheoryEvaluationResult {
  if (question.type === 'choice') {
    return evaluateChoiceQuestion(question, selectedIndex);
  }
  return evaluateFreeQuestion(question, freeText);
}
