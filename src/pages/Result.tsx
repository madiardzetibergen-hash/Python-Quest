import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  Dumbbell,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { GameButton } from '../components/GameButton';
import { PaperPanel } from '../components/PaperPanel';
import { LocationThumbnail, SpriteIcon } from '../components/SpriteIcon';
import { practiceData, theoryData } from '../data/examData';
import {
  countPracticeCompleted,
  countTheoryCompleted,
  formatScoreOutOf,
  formatScoreOutOf12,
  formatUnits,
} from '../engine/scoring';
import { assetUrl, WELCOME_BG_PATH } from '../game/assets';
import { useExamStore } from '../store/examStore';
import { generateAndDownloadExamPdf } from '../utils/pdf';
import { playSound } from '../utils/sound';
import { formatDateTimeRu } from '../utils/storage';
import { formatElapsedClock } from '../utils/timer';

export function Result() {
  const snapshot = useExamStore((s) => s.finishedSnapshot);
  const training = useExamStore((s) => s.training);
  const soundEnabled = useExamStore((s) => s.settings.soundEnabled);
  const startTraining = useExamStore((s) => s.startTraining);
  const resetExamForRetry = useExamStore((s) => s.resetExamForRetry);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRetry, setConfirmRetry] = useState(false);

  if (!snapshot) {
    return null;
  }

  const theoryStat = countTheoryCompleted(snapshot.theoryAnswers);
  const practiceStat = countPracticeCompleted(snapshot.practiceTasks);

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfNotice(null);
    try {
      const { filename, pageCount } = await generateAndDownloadExamPdf(snapshot, training);
      playSound('success', soundEnabled);
      setPdfNotice({
        ok: true,
        text: `PDF «${filename}» скачан (${pageCount} стр.) — со всеми ответами, кодом и баллами!`,
      });
    } catch (err) {
      playSound('error', soundEnabled);
      setPdfNotice({
        ok: false,
        text:
          err instanceof Error
            ? `Ошибка создания PDF: ${err.message}`
            : 'Не удалось сформировать PDF. Попробуй ещё раз.',
      });
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <main
      className="relative flex min-h-screen w-full flex-col items-center justify-center bg-night-900 bg-cover bg-center px-3 py-8 sm:px-6"
      style={{ backgroundImage: `url(${assetUrl(WELCOME_BG_PATH)})` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-night-950/72" aria-hidden="true" />

      <div className="relative z-10 flex w-full max-w-[840px] flex-col items-center">
        {/* Golden Trophy above the banner matching 00_approved_reference.webp */}
        <div className="relative mb-1 flex items-center justify-center">
          <div
            className="pointer-events-none absolute h-24 w-24 rounded-full bg-gold-400/25 blur-xl"
            aria-hidden="true"
          />
          <SpriteIcon
            name="trophy"
            size={92}
            className="relative z-10 animate-bob drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
            label="Золотой кубок участника"
          />
        </div>

        {/* Dark Header Ribbon */}
        <div className="hud-pill relative z-20 -mb-4 rounded-2xl border-2 border-gold-400/70 bg-night-900 px-6 py-2 text-center shadow-xl">
          <h1 className="text-xl font-extrabold text-parchment-50 sm:text-2xl">
            {snapshot.finishReason === 'timeout'
              ? 'Время вышло — экзамен завершён!'
              : 'Экзамен завершён!'}
          </h1>
        </div>

        {/* Main Result Parchment Card */}
        <PaperPanel className="w-full px-5 pb-5 pt-8 sm:px-7 sm:pb-6">
          <div className="grid items-center gap-6 md:grid-cols-2">
            {/* Score & Honest Status */}
            <div className="flex flex-col items-center text-center md:border-r md:border-parchment-400 md:pr-6">
              <p className="text-sm font-extrabold uppercase tracking-wide text-ink-500">
                {snapshot.participantName} · Твой результат
              </p>
              <p
                className="mt-1 text-5xl font-extrabold tracking-tight text-ink-900 sm:text-6xl"
                data-testid="final-score"
              >
                {formatScoreOutOf12(snapshot.totalUnits)}
              </p>

              {/* Honest pass/support status — NEVER displays "пройден" under 70 units */}
              {snapshot.passed ? (
                <div
                  data-testid="final-status-badge"
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-emeraldQuest-600 px-4 py-1.5 text-sm font-extrabold text-white shadow"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Экзамен пройден!
                </div>
              ) : (
                <div
                  data-testid="final-status-badge"
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-gold-600 px-4 py-1.5 text-sm font-extrabold text-white shadow"
                >
                  <Sparkles className="h-4 w-4" />
                  Продолжим тренировку!
                </div>
              )}

              {!snapshot.passed && (
                <p className="mt-2.5 max-w-xs text-xs font-bold leading-relaxed text-ink-700">
                  Для прохождения нужно 7 баллов из 12. Ты всё равно получаешь сертификат участия в
                  PDF и можешь потренироваться прямо сейчас!
                </p>
              )}

              {snapshot.hasManualReviewItems && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold-600/50 bg-gold-300/35 px-3 py-1.5 text-xs font-extrabold text-gold-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Есть ответы для проверки преподавателем
                </div>
              )}
            </div>

            {/* Detailed Breakdown */}
            <div className="space-y-3 text-base">
              <div className="flex items-center justify-between rounded-xl border border-parchment-400 bg-parchment-50 px-4 py-2.5">
                <span className="flex items-center gap-2 font-extrabold text-ink-900">
                  <BookOpen className="h-5 w-5 text-gold-600" />
                  Теория ({theoryStat.checked}/{theoryData.questions.length})
                </span>
                <span className="font-extrabold text-ink-900">
                  {formatScoreOutOf(snapshot.theoryUnits, 80)} б.
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-parchment-400 bg-parchment-50 px-4 py-2.5">
                <span className="flex items-center gap-2 font-extrabold text-ink-900">
                  <Code2 className="h-5 w-5 text-emeraldQuest-700" />
                  Практика ({practiceStat.solved}/{practiceData.challenges.length})
                </span>
                <span className="font-extrabold text-ink-900">
                  {formatScoreOutOf(snapshot.practiceUnits, 40)} б.
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-parchment-400 bg-parchment-50 px-4 py-2.5">
                <span className="flex items-center gap-2 font-extrabold text-ink-900">
                  <Clock className="h-5 w-5 text-night-700" />
                  Время
                </span>
                <span className="font-mono font-bold text-ink-900">
                  {formatElapsedClock(snapshot.elapsedMs)} / 60:00
                </span>
              </div>

              <p className="text-right text-xs font-semibold text-ink-500">
                Завершено: {formatDateTimeRu(snapshot.finishedAt)} · Сессия {snapshot.sessionId}
              </p>
            </div>
          </div>

          {/* Separate Post-Exam Training Result Banner (keeps official exam result immutable) */}
          {training && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-emeraldQuest-600/50 bg-emeraldQuest-400/20 px-4 py-2.5 text-sm">
              <span className="font-extrabold text-emeraldQuest-700">
                Отдельный результат тренировки: {formatScoreOutOf12(training.totalUnits)} (кристаллы:{' '}
                {training.crystalsEarned.length}/5)
              </span>
              <span className="text-xs font-bold text-ink-700">
                Исходный экзаменационный балл ({formatScoreOutOf12(snapshot.totalUnits)}) сохранён
                без изменений.
              </span>
            </div>
          )}

          {/* 5 Locations & Crystals Showcase */}
          <div className="mt-6">
            <p className="text-xs font-extrabold uppercase tracking-wide text-ink-500">
              Твой путь по 5 испытаниям (кристаллов: {snapshot.crystalsEarned.length} / 5)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {practiceData.challenges.map((ch) => {
                const task = snapshot.practiceTasks[ch.id];
                const solved = Boolean(task && !task.dirtySinceCheck && task.crystalEarned);
                const units = task && !task.dirtySinceCheck ? task.units : 0;
                return (
                  <div
                    key={ch.id}
                    className={`relative overflow-hidden rounded-xl border-2 bg-night-900 ${
                      solved ? 'border-emeraldQuest-500' : 'border-parchment-400'
                    }`}
                  >
                    <LocationThumbnail
                      location={ch.location}
                      className={`h-20 w-full ${solved ? '' : 'opacity-65 grayscale-[40%]'}`}
                    />
                    {solved && (
                      <div className="absolute right-1 top-1 rounded-full bg-night-950/80 p-0.5">
                        <SpriteIcon name="crystal" size={22} />
                      </div>
                    )}
                    <div className="bg-night-900 px-2 py-1.5 text-center">
                      <p className="truncate text-[11px] font-extrabold text-parchment-100">
                        {ch.title}
                      </p>
                      <p className="text-[10px] font-bold text-gold-300">
                        {formatUnits(units)} / 0,8
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {pdfNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-bold ${
                pdfNotice.ok
                  ? 'border-emeraldQuest-600/50 bg-emeraldQuest-400/20 text-emeraldQuest-700'
                  : 'border-coralQuest-500/60 bg-coralQuest-400/20 text-coralQuest-600'
              }`}
            >
              {pdfNotice.text}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <GameButton
              variant="gold"
              size="md"
              disabled={pdfBusy}
              onClick={() => void handleDownloadPdf()}
              data-testid="download-pdf-button"
            >
              {pdfBusy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5" />
              )}
              Скачать результат (PDF)
            </GameButton>

            <GameButton
              variant={snapshot.passed ? 'parchment' : 'green'}
              size="md"
              onClick={() => {
                playSound('click', soundEnabled);
                startTraining();
              }}
              data-testid="start-training-button"
            >
              <Dumbbell className="h-5 w-5" />
              {snapshot.passed ? 'Потренироваться ещё' : 'Продолжить тренировку'}
            </GameButton>

            <GameButton
              variant="dark"
              size="md"
              onClick={() => setConfirmRetry(true)}
              data-testid="retry-exam-button"
            >
              <RotateCcw className="h-5 w-5" />
              Пройти ещё раз
            </GameButton>
          </div>
        </PaperPanel>
      </div>

      <ConfirmModal
        open={confirmRetry}
        title="Начать новый экзамен?"
        message="Начнётся новая попытка с чистого листа и новым таймером на 60 минут. Советуем сначала скачать PDF с текущим результатом!"
        confirmLabel="Да, начать заново"
        cancelLabel="Остаться на результате"
        confirmVariant="gold"
        onCancel={() => setConfirmRetry(false)}
        onConfirm={() => {
          setConfirmRetry(false);
          resetExamForRetry();
        }}
      />
    </main>
  );
}
