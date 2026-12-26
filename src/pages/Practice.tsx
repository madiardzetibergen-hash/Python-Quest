import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { CodeEditor } from '../components/CodeEditor';
import { ConfirmModal } from '../components/ConfirmModal';
import { GameButton } from '../components/GameButton';
import { HintDialog } from '../components/HintDialog';
import { PaperPanel } from '../components/PaperPanel';
import { SpriteIcon } from '../components/SpriteIcon';
import { Terminal } from '../components/Terminal';
import { practiceData } from '../data/examData';
import { pythonClient } from '../engine/pythonClient';
import { formatUnits } from '../engine/scoring';
import type { PyodideRuntimeStatus, UserRunResult } from '../engine/types';
import { stageEvents } from '../game/events';
import { PhaserStage } from '../game/PhaserStage';
import { useExamStore } from '../store/examStore';
import { playSound } from '../utils/sound';

export function Practice() {
  const practiceIndex = useExamStore((s) => s.practiceIndex);
  const practiceTasks = useExamStore((s) => s.practiceTasks);
  const settings = useExamStore((s) => s.settings);
  const status = useExamStore((s) => s.status);
  const training = useExamStore((s) => s.training);

  const setPracticeIndex = useExamStore((s) => s.setPracticeIndex);
  const setPracticeCode = useExamStore((s) => s.setPracticeCode);
  const recordPracticeCheck = useExamStore((s) => s.recordPracticeCheck);
  const revealPracticeHint = useExamStore((s) => s.revealPracticeHint);
  const resetPracticeCode = useExamStore((s) => s.resetPracticeCode);
  const navigateTo = useExamStore((s) => s.navigateTo);

  const isTraining = Boolean(training?.active);
  const readOnly = status === 'finished' && !isTraining;
  const activeTasks = isTraining && training ? training.practiceTasks : practiceTasks;

  const challenge = practiceData.challenges[practiceIndex];
  const task = activeTasks[challenge.id];

  const [activeTab, setActiveTab] = useState<'console' | 'tests'>('console');
  const [isBusy, setIsBusy] = useState(false);
  const [runResult, setRunResult] = useState<UserRunResult | null>(null);
  const [presetStdinText, setPresetStdinText] = useState('');
  const [interactiveQueue, setInteractiveQueue] = useState<string[]>([]);
  const [hintOpen, setHintOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pyStatus, setPyStatus] = useState<PyodideRuntimeStatus>(
    () => pythonClient.getStatus().status,
  );
  const [pyError, setPyError] = useState<string | null>(
    () => pythonClient.getStatus().errorMessage,
  );

  useEffect(() => {
    const unsub = pythonClient.subscribe((st, err) => {
      setPyStatus(st);
      setPyError(err);
    });
    void pythonClient.ensureReady().catch(() => undefined);
    return unsub;
  }, []);

  // Reset transient terminal state when switching between P01..P05
  useEffect(() => {
    setRunResult(null);
    setInteractiveQueue([]);
    setPresetStdinText('');
    setActiveTab(task?.lastCheck ? 'tests' : 'console');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  const executeRun = async (stdinValues: string[]) => {
    if (readOnly || isBusy) return;
    setIsBusy(true);
    setActiveTab('console');
    try {
      const res = await pythonClient.runUserCode(task.code, stdinValues);
      setRunResult(res);
      stageEvents.emit({
        type: 'RUN_REACTION',
        challengeId: challenge.id,
        stdout: res.stdout,
        status: res.status,
      });
      if (res.status === 'error' || res.status === 'timeout') {
        playSound('error', settings.soundEnabled);
      } else if (res.status === 'ok') {
        playSound('click', settings.soundEnabled);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunClick = () => {
    const prefilled =
      presetStdinText.trim().length > 0
        ? presetStdinText.replace(/\r\n/g, '\n').split('\n')
        : [];
    setInteractiveQueue(prefilled);
    void executeRun(prefilled);
  };

  const handleInteractiveInputSubmit = (line: string) => {
    const nextQueue = [...interactiveQueue, line];
    setInteractiveQueue(nextQueue);
    void executeRun(nextQueue);
  };

  const handleCheckClick = async () => {
    if (readOnly || isBusy) return;
    setIsBusy(true);
    setActiveTab('tests');
    try {
      const outcome = await pythonClient.checkChallenge(challenge, task.code);
      recordPracticeCheck(challenge.id, outcome);
      stageEvents.emit({
        type: 'CHECK_RESULT',
        challengeId: challenge.id,
        allPassed: outcome.allPassed,
        passedCount: outcome.passedCount,
        totalCount: outcome.totalCount,
        astPassed: outcome.astCheck.passed,
      });
      if (outcome.allPassed) {
        playSound('crystal', settings.soundEnabled);
      } else if (outcome.units > 0) {
        playSound('success', settings.soundEnabled);
      } else {
        playSound('error', settings.soundEnabled);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenHints = () => {
    if (task.maxHintLevel === 0) {
      revealPracticeHint(challenge.id);
    }
    setHintOpen(true);
    playSound('click', settings.soundEnabled);
  };

  const effectiveUnits = task.dirtySinceCheck ? 0 : task.units;
  const crystalEarned = !task.dirtySinceCheck && task.crystalEarned;

  const accessibleSceneSummary = crystalEarned
    ? `Локация «${challenge.title}»: испытание пройдено, кристалл получен.`
    : task.lastCheck
      ? `Локация «${challenge.title}»: пройдено ${task.lastCheck.passedCount} из ${task.lastCheck.totalCount} тестов.`
      : `Локация «${challenge.title}»: ${challenge.story}`;

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-3 pb-8 pt-1 sm:px-5">
      {/* Level Selector Tabs P01..P05 */}
      <nav
        aria-label="Переключение практических заданий"
        className="mb-3 flex flex-wrap items-center gap-1.5"
      >
        {practiceData.challenges.map((ch, idx) => {
          const st = activeTasks[ch.id];
          const isCurrent = idx === practiceIndex;
          const solved = Boolean(st && !st.dirtySinceCheck && st.crystalEarned);
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => setPracticeIndex(idx)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition sm:text-sm ${
                isCurrent
                  ? 'border-gold-400 bg-gold-400 text-ink-900'
                  : solved
                    ? 'border-emeraldQuest-500/70 bg-emeraldQuest-700/45 text-parchment-50 hover:border-emeraldQuest-400'
                    : 'border-night-600 bg-night-850/90 text-parchment-200 hover:border-gold-400/70'
              }`}
            >
              {solved && <SpriteIcon name="crystal" size={18} />}
              <span>
                {idx + 1}. {ch.title}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Two-column layout: 42% left (Scene + Parchment Task), 58% right (Editor + Actions + Terminal) */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN */}
        <section className="flex min-w-0 flex-col gap-3.5 lg:col-span-5">
          <PhaserStage
            challengeId={challenge.id}
            location={challenge.location}
            avatar={settings.avatar}
            crystalEarned={crystalEarned}
            reducedMotion={settings.reducedMotion}
            accessibleSummary={accessibleSceneSummary}
          />

          <PaperPanel className="flex-1 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SpriteIcon name="lantern" size={26} />
                <h1 className="text-lg font-extrabold text-ink-900 sm:text-xl">
                  {practiceIndex + 1}. {challenge.title}
                </h1>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  crystalEarned
                    ? 'bg-emeraldQuest-500/25 text-emeraldQuest-700'
                    : 'bg-parchment-300 text-ink-700'
                }`}
              >
                {formatUnits(effectiveUnits)} / 0,8 б.
              </span>
            </div>

            <p className="mt-2 text-sm font-semibold leading-relaxed text-ink-700">
              {challenge.story}
            </p>

            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm font-bold leading-snug text-ink-900">
              {challenge.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            {/* Example Input & Output */}
            <div className="mt-3.5 grid gap-2 rounded-xl border border-parchment-400 bg-parchment-50 p-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-extrabold text-ink-700">Пример ввода:</p>
                <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-night-900 px-2.5 py-1.5 font-mono text-xs text-parchment-100">
                  {challenge.exampleInput.join('\n')}
                </pre>
              </div>
              <div>
                <p className="font-extrabold text-ink-700">Пример вывода:</p>
                <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-night-900 px-2.5 py-1.5 font-mono text-xs text-emeraldQuest-400">
                  {challenge.exampleOutput.join('\n')}
                </pre>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <GameButton variant="parchment" size="sm" onClick={handleOpenHints}>
                <Lightbulb className="h-4 w-4 text-gold-600" />
                Подсказка {task.maxHintLevel > 0 ? `(${task.maxHintLevel}/${challenge.hints.length})` : ''}
              </GameButton>

              {crystalEarned && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emeraldQuest-700">
                  <Sparkles className="h-4 w-4" />
                  Кристалл собран!
                </span>
              )}
            </div>
          </PaperPanel>
        </section>

        {/* RIGHT COLUMN: Code Editor + Controls + Terminal/Tests */}
        <section className="flex min-w-0 flex-col gap-3 lg:col-span-7">
          <div className="flex items-center justify-between rounded-xl border border-[#2D3B57] bg-[#172134] px-3.5 py-2 text-xs">
            <span className="font-mono font-bold text-gold-300">
              {challenge.id.toLowerCase()}.py — Python 3
            </span>
            <span className="font-semibold text-parchment-300/75">
              {readOnly ? 'Только чтение (экзамен завершён)' : 'Автосохранение активно'}
            </span>
          </div>

          {pyStatus === 'loading' && (
            <div className="flex items-center gap-2 rounded-xl border border-gold-400/50 bg-night-850 px-3.5 py-2 text-xs font-bold text-gold-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Восстанавливаем Python-движок после перезагрузки страницы...
            </div>
          )}

          {pyStatus === 'error' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-coralQuest-400/60 bg-coralQuest-600/20 px-3.5 py-2 text-xs font-bold text-coralQuest-400">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Ошибка Python: {pyError || 'не удалось запустить Pyodide'}
              </span>
              <button
                type="button"
                onClick={() => void pythonClient.retryInit().catch(() => undefined)}
                className="inline-flex items-center gap-1 rounded-lg bg-gold-400 px-2.5 py-1 text-xs font-extrabold text-night-950"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Повторить
              </button>
            </div>
          )}

          <CodeEditor
            value={task.code}
            onChange={(next) => setPracticeCode(challenge.id, next)}
            readOnly={readOnly}
            ariaLabel={`Редактор кода для задания ${challenge.title}`}
          />

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <GameButton
                variant="green"
                size="sm"
                disabled={readOnly || isBusy}
                onClick={handleRunClick}
                data-testid="practice-run-button"
              >
                <Play className="h-4 w-4 fill-current" />
                Запустить
              </GameButton>

              <GameButton
                variant="gold"
                size="sm"
                disabled={readOnly || isBusy}
                onClick={() => void handleCheckClick()}
                data-testid="practice-check-button"
              >
                <CheckCircle2 className="h-4 w-4" />
                Проверить
              </GameButton>

              <GameButton
                variant="dark"
                size="sm"
                disabled={readOnly || isBusy}
                onClick={() => setConfirmClear(true)}
                data-testid="practice-clear-button"
              >
                <RotateCcw className="h-4 w-4" />
                Очистить
              </GameButton>
            </div>

            <div className="flex items-center gap-2">
              <GameButton
                variant="dark"
                size="sm"
                onClick={() => {
                  if (practiceIndex > 0) setPracticeIndex(practiceIndex - 1);
                  else navigateTo('map');
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                {practiceIndex > 0 ? 'Назад' : 'Карта'}
              </GameButton>

              <GameButton
                variant="parchment"
                size="sm"
                onClick={() => {
                  if (practiceIndex < practiceData.challenges.length - 1) {
                    setPracticeIndex(practiceIndex + 1);
                  } else {
                    navigateTo('map');
                  }
                }}
              >
                {practiceIndex < practiceData.challenges.length - 1 ? 'Далее' : 'На карту'}
                <ArrowRight className="h-4 w-4" />
              </GameButton>
            </div>
          </div>

          <Terminal
            activeTab={activeTab}
            onTabChange={setActiveTab}
            runResult={runResult}
            checkOutcome={task.lastCheck}
            dirtySinceCheck={task.dirtySinceCheck}
            isBusy={isBusy}
            presetStdinText={presetStdinText}
            onPresetStdinChange={setPresetStdinText}
            exampleInput={challenge.exampleInput}
            onSubmitInteractiveInput={handleInteractiveInputSubmit}
            readOnly={readOnly}
          />
        </section>
      </div>

      <HintDialog
        open={hintOpen}
        hints={challenge.hints}
        revealedCount={Math.max(1, task.maxHintLevel)}
        onRevealNext={() => revealPracticeHint(challenge.id)}
        onClose={() => setHintOpen(false)}
      />

      <ConfirmModal
        open={confirmClear}
        title="Очистить код в редакторе?"
        message="Твой текущий код в этом задании будет заменён на пустой стартовый шаблон."
        confirmLabel="Да, очистить"
        confirmVariant="danger"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          resetPracticeCode(challenge.id);
          setRunResult(null);
        }}
      />
    </main>
  );
}
