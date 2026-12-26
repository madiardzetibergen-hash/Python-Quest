import { jsPDF } from 'jspdf';
import { practiceData, theoryData } from '../data/examData';
import { formatScoreOutOf, formatScoreOutOf12, formatUnits, QUESTION_MAX_UNITS } from '../engine/scoring';
import type { ExamSnapshot, TrainingState } from '../engine/types';
import { buildPdfFilename, formatDateTimeRu } from './storage';
import { formatElapsedClock } from './timer';

interface LoadedFonts {
  nunitoRegular: string;
  nunitoBold: string;
  monoRegular: string;
}

let cachedFonts: LoadedFonts | null = null;

async function fetchFontBase64(relativePath: string): Promise<string> {
  const base = import.meta.env.BASE_URL || '/';
  const url = `${base}fonts/${relativePath}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Не удалось загрузить локальный шрифт ${relativePath} (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function ensureFontsLoaded(): Promise<LoadedFonts> {
  if (cachedFonts) return cachedFonts;
  const [nunitoRegular, nunitoBold, monoRegular] = await Promise.all([
    fetchFontBase64('Nunito-Regular.ttf'),
    fetchFontBase64('Nunito-Bold.ttf'),
    fetchFontBase64('JetBrainsMono-Regular.ttf'),
  ]);
  cachedFonts = { nunitoRegular, nunitoBold, monoRegular };
  return cachedFonts;
}

/**
 * Generates and downloads a full multi-page Cyrillic PDF report & certificate
 * for any student regardless of score. Never sends data to external servers.
 */
export async function generateAndDownloadExamPdf(
  snapshot: ExamSnapshot,
  training?: TrainingState | null,
): Promise<{ filename: string; pageCount: number }> {
  const fonts = await ensureFontsLoaded();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  doc.addFileToVFS('Nunito-Regular.ttf', fonts.nunitoRegular);
  doc.addFont('Nunito-Regular.ttf', 'Nunito', 'normal');
  doc.addFileToVFS('Nunito-Bold.ttf', fonts.nunitoBold);
  doc.addFont('Nunito-Bold.ttf', 'Nunito', 'bold');
  doc.addFileToVFS('JetBrainsMono-Regular.ttf', fonts.monoRegular);
  doc.addFont('JetBrainsMono-Regular.ttf', 'JetBrainsMono', 'normal');

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 16;

  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 16;
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxW: number,
    lineHeight: number,
    fontName: 'Nunito' | 'JetBrainsMono' = 'Nunito',
    fontStyle: 'normal' | 'bold' = 'normal',
    fontSize = 10,
    color: [number, number, number] = [36, 34, 31],
  ) => {
    doc.setFont(fontName, fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 1);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  // === HERO CERTIFICATE HEADER ===
  doc.setFillColor(18, 29, 51); // #121D33
  doc.roundedRect(marginX, y, contentWidth, 34, 4, 4, 'F');
  doc.setDrawColor(251, 203, 72); // #FBCB48
  doc.setLineWidth(0.8);
  doc.roundedRect(marginX + 1.5, y + 1.5, contentWidth - 3, 31, 3, 3, 'S');

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(251, 203, 72);
  doc.text('PYTHON ЭКЗАМЕН / PYTHON QUEST', pageWidth / 2, y + 12, { align: 'center' });

  doc.setFont('Nunito', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(241, 229, 203);
  doc.text('Сертификат участника и подробный отчёт экзамена', pageWidth / 2, y + 20, {
    align: 'center',
  });

  doc.setFontSize(9);
  doc.setTextColor(196, 208, 228);
  doc.text(
    `Сессия: ${snapshot.sessionId}  |  Дата завершения: ${formatDateTimeRu(snapshot.finishedAt)}`,
    pageWidth / 2,
    y + 28,
    { align: 'center' },
  );

  y += 40;

  // === SUMMARY PARCHMENT CARD ===
  doc.setFillColor(245, 236, 218); // #F5ECDA
  doc.setDrawColor(184, 155, 107);
  doc.setLineWidth(0.5);
  doc.roundedRect(marginX, y, contentWidth, 42, 3, 3, 'FD');

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(36, 34, 31);
  doc.text(`Участник: ${snapshot.participantName}`, marginX + 6, y + 10);

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(snapshot.passed ? 43 : 168, snapshot.passed ? 115 : 92, snapshot.passed ? 63 : 30);
  doc.text(`Итоговый балл: ${formatScoreOutOf12(snapshot.totalUnits)}`, marginX + 6, y + 21);

  const statusText = snapshot.passed
    ? 'Статус: Экзамен пройден (проходной балл — 7 из 12)'
    : 'Статус: Продолжим тренировку (проходной балл — 7 из 12; сертификат участия выдан)';
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(snapshot.passed ? 43 : 140, snapshot.passed ? 115 : 70, snapshot.passed ? 63 : 35);
  doc.text(statusText, marginX + 6, y + 28);

  doc.setFont('Nunito', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(58, 52, 46);
  const finishModeText =
    snapshot.finishReason === 'timeout' ? 'автозавершение по таймеру 00:00' : 'завершён учеником';
  doc.text(
    `Теория: ${formatScoreOutOf(snapshot.theoryUnits, 80)}   |   Практика: ${formatScoreOutOf(snapshot.practiceUnits, 40)}   |   Кристаллы: ${snapshot.crystalsEarned.length}/5`,
    marginX + 6,
    y + 34,
  );
  doc.text(
    `Затрачено времени: ${formatElapsedClock(snapshot.elapsedMs)} из 60:00 (${finishModeText})`,
    marginX + 6,
    y + 39,
  );

  y += 48;

  if (snapshot.hasManualReviewItems) {
    doc.setFont('Nunito', 'bold');
    doc.setFontSize(8.8);
    const reviewLines = doc.splitTextToSize(
      'Внимание преподавателю: некоторые свободные ответы отмечены для ручной проверки (оценка предварительная).',
      contentWidth - 8,
    ) as string[];
    const boxH = Math.max(11, reviewLines.length * 4.5 + 4);
    ensureSpace(boxH + 4);
    doc.setFillColor(255, 244, 214);
    doc.setDrawColor(214, 158, 46);
    doc.roundedRect(marginX, y, contentWidth, boxH, 2, 2, 'FD');
    doc.setTextColor(124, 82, 18);
    doc.text(reviewLines, marginX + 4, y + 5.5);
    y += boxH + 4;
  }

  if (training && (training.totalUnits !== snapshot.totalUnits || training.crystalsEarned.length !== snapshot.crystalsEarned.length)) {
    doc.setFont('Nunito', 'normal');
    doc.setFontSize(8.8);
    const trLines = doc.splitTextToSize(
      `Отдельный результат тренировки после экзамена: ${formatScoreOutOf12(training.totalUnits)} (исходный балл экзамена сохранён без изменений).`,
      contentWidth - 8,
    ) as string[];
    const boxH = Math.max(10, trLines.length * 4.5 + 4);
    ensureSpace(boxH + 4);
    doc.setFillColor(232, 245, 233);
    doc.setDrawColor(73, 170, 59);
    doc.roundedRect(marginX, y, contentWidth, boxH, 2, 2, 'FD');
    doc.setTextColor(43, 115, 63);
    doc.text(trLines, marginX + 4, y + 5.5);
    y += boxH + 4;
  }

  // === SECTION 1: THEORY (ALL 10 QUESTIONS) ===
  ensureSpace(16);
  doc.setFillColor(27, 34, 51);
  doc.roundedRect(marginX, y, contentWidth, 9, 2, 2, 'F');
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(251, 203, 72);
  doc.text(`Раздел 1. Теория — ${formatScoreOutOf(snapshot.theoryUnits, 80)} баллов`, marginX + 4, y + 6.2);
  y += 13;

  for (let i = 0; i < theoryData.questions.length; i += 1) {
    const q = theoryData.questions[i];
    const ans = snapshot.theoryAnswers[q.id];
    ensureSpace(24);

    // Header line of question
    doc.setDrawColor(216, 192, 148);
    doc.setLineWidth(0.3);
    doc.line(marginX, y - 3.8, marginX + contentWidth, y - 3.8);

    const scoreStr = `${formatUnits(ans?.units ?? 0)} / ${formatUnits(QUESTION_MAX_UNITS)}`;
    const reviewFlag = ans?.evaluation?.needsManualReview ? '  [НА ПРОВЕРКУ ПРЕПОДАВАТЕЛЮ]' : '';
    const hintFlag = ans?.hintUsed ? 'Подсказка: да' : 'Подсказка: нет';
    const statusLabel =
      ans?.status === 'checked'
        ? ans.evaluation?.isPreliminary
          ? 'Проверено (предвар.)'
          : 'Проверено'
        : ans?.status === 'skipped'
          ? 'Пропущено'
          : 'Без ответа';

    writeWrapped(
      `${i + 1}. [${q.id}] ${q.prompt}`,
      marginX,
      contentWidth,
      4.8,
      'Nunito',
      'bold',
      10,
      [36, 34, 31],
    );

    if (q.code) {
      writeWrapped(q.code, marginX + 4, contentWidth - 8, 4.2, 'JetBrainsMono', 'normal', 8.5, [45, 58, 82]);
    }

    let studentAnswerDisplay = '— (нет ответа)';
    if (q.type === 'choice') {
      if (ans && ans.selectedIndex !== null && q.options[ans.selectedIndex] !== undefined) {
        studentAnswerDisplay = q.options[ans.selectedIndex];
      } else if (ans?.status === 'skipped') {
        studentAnswerDisplay = '— (вопрос пропущен)';
      }
    } else {
      if (ans && ans.freeText.trim().length > 0) {
        studentAnswerDisplay = ans.freeText.trim();
      } else if (ans?.status === 'skipped') {
        studentAnswerDisplay = '— (вопрос пропущен)';
      }
    }

    writeWrapped(
      `Ответ ученика: ${studentAnswerDisplay}`,
      marginX + 2,
      contentWidth - 4,
      4.6,
      'Nunito',
      'normal',
      9.5,
      [50, 48, 44],
    );

    writeWrapped(
      `Балл: ${scoreStr}  |  Статус: ${statusLabel}  |  Попыток: ${ans?.attempts ?? 0}  |  ${hintFlag}${reviewFlag}`,
      marginX + 2,
      contentWidth - 4,
      4.5,
      'Nunito',
      'bold',
      8.5,
      ans?.evaluation?.needsManualReview ? [168, 92, 18] : [73, 86, 108],
    );

    y += 3;
  }

  // === SECTION 2: PRACTICE (ALL 5 CHALLENGES) ===
  ensureSpace(20);
  y += 2;
  doc.setFillColor(27, 34, 51);
  doc.roundedRect(marginX, y, contentWidth, 9, 2, 2, 'F');
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(112, 211, 87);
  doc.text(`Раздел 2. Практика — ${formatScoreOutOf(snapshot.practiceUnits, 40)} баллов`, marginX + 4, y + 6.2);
  y += 13;

  for (let i = 0; i < practiceData.challenges.length; i += 1) {
    const ch = practiceData.challenges[i];
    const task = snapshot.practiceTasks[ch.id];
    ensureSpace(30);

    doc.setDrawColor(190, 200, 216);
    doc.setLineWidth(0.35);
    doc.line(marginX, y - 3.8, marginX + contentWidth, y - 3.8);

    const effectiveUnits = task && !task.dirtySinceCheck ? task.units : 0;
    const scoreStr = `${formatUnits(effectiveUnits)} / ${formatUnits(QUESTION_MAX_UNITS)}`;
    const crystalText = task && !task.dirtySinceCheck && task.crystalEarned ? 'Кристалл собран' : 'Кристалл не собран';
    const dirtyNote = task?.dirtySinceCheck ? ' (код изменён без повторной проверки!)' : '';

    writeWrapped(
      `Задание ${i + 1} [${ch.id}]: ${ch.title} — ${scoreStr} баллов`,
      marginX,
      contentWidth,
      5.2,
      'Nunito',
      'bold',
      10.5,
      [18, 29, 51],
    );

    writeWrapped(
      `Попыток проверки: ${task?.attempts ?? 0}  |  Подсказок открыто: ${task?.maxHintLevel ?? 0} из ${ch.hints.length}  |  ${crystalText}${dirtyNote}`,
      marginX + 2,
      contentWidth - 4,
      4.4,
      'Nunito',
      'normal',
      8.8,
      [73, 86, 108],
    );

    if (task?.lastCheck && !task.lastCheck.astCheck.passed) {
      const astReason = task.lastCheck.astCheck.friendlyMessages.join(' ');
      writeWrapped(
        `Требования AST не выполнены: ${astReason}`,
        marginX + 2,
        contentWidth - 4,
        4.4,
        'Nunito',
        'bold',
        8.5,
        [178, 75, 64],
      );
    }

    // Student Python Code block with safe line wrapping & pagination
    writeWrapped('Код ученика:', marginX + 2, contentWidth - 4, 4.4, 'Nunito', 'bold', 9, [36, 34, 31]);

    const codeText = (task?.code ?? '').replace(/\r\n/g, '\n');
    const rawCodeLines = codeText.trim().length > 0 ? codeText.split('\n') : ['# (код не введён)'];
    doc.setFont('JetBrainsMono', 'normal');
    doc.setFontSize(8.2);

    for (let ln = 0; ln < rawCodeLines.length; ln += 1) {
      const numbered = `${String(ln + 1).padStart(2, ' ')} | ${rawCodeLines[ln]}`;
      const wrappedCodeLines = doc.splitTextToSize(numbered, contentWidth - 8) as string[];
      for (const wLine of wrappedCodeLines) {
        ensureSpace(4.6);
        doc.setFillColor(241, 243, 248);
        doc.rect(marginX + 2, y - 3.3, contentWidth - 4, 4.3, 'F');
        doc.setFont('JetBrainsMono', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(27, 34, 51);
        doc.text(wLine, marginX + 4, y);
        y += 4.3;
      }
    }
    y += 2;

    // Test Outcomes
    writeWrapped('Результаты тестов:', marginX + 2, contentWidth - 4, 4.4, 'Nunito', 'bold', 9, [36, 34, 31]);

    if (task?.lastCheck && task.lastCheck.tests.length > 0) {
      for (let t = 0; t < task.lastCheck.tests.length; t += 1) {
        const tc = task.lastCheck.tests[t];
        const statusMark = tc.passed ? '[OK]' : '[НЕ ПРОЙДЕН]';
        const stdinText = tc.stdin.join(' / ');
        const expectedText = tc.expectedLines.join(' | ');
        const actualText = tc.actualLines.length > 0 ? tc.actualLines.join(' | ') : '(пусто)';
        const errSuffix = tc.friendlyError ? ` | Ошибка: ${tc.friendlyError}` : '';

        writeWrapped(
          `  Тест ${t + 1} (${tc.label}): ${statusMark} (+${formatUnits(tc.unitsEarned)}) — Вход: [${stdinText}] | Ожидалось: "${expectedText}" | Получено: "${actualText}"${errSuffix}`,
          marginX + 2,
          contentWidth - 4,
          4.2,
          'Nunito',
          'normal',
          8.3,
          tc.passed ? [43, 115, 63] : [168, 60, 52],
        );
      }
    } else {
      writeWrapped(
        '  Проверка тестов ещё не запускалась.',
        marginX + 2,
        contentWidth - 4,
        4.2,
        'Nunito',
        'normal',
        8.5,
        [109, 99, 87],
      );
    }

    y += 4;
  }

  // === PAGE NUMBERS FOOTER ===
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('Nunito', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Python Экзамен / Python Quest — ${snapshot.participantName} — Стр. ${p} из ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' },
    );
  }

  const filename = buildPdfFilename(snapshot.participantName, snapshot.finishedAt);
  doc.save(filename);
  return { filename, pageCount };
}
