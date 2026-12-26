import { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Code2, Crown, Lock } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { GameButton } from '../components/GameButton';
import { SpriteIcon } from '../components/SpriteIcon';
import { practiceData } from '../data/examData';
import {
  countPracticeCompleted,
  countTheoryCompleted,
  formatUnits,
  isFinalUnlocked,
  isPracticeUnlocked,
} from '../engine/scoring';
import { assetUrl, WORLD_MAP_PATH } from '../game/assets';
import { useExamStore } from '../store/examStore';
import { playSound } from '../utils/sound';

const STONE_POSITIONS = [
  { left: '38.8%', top: '65.5%' },
  { left: '45.5%', top: '67.5%' },
  { left: '52.2%', top: '68.0%' },
  { left: '58.9%', top: '66.2%' },
  { left: '65.5%', top: '64.0%' },
];

export function WorldMap() {
  const theoryAnswers = useExamStore((s) => s.theoryAnswers);
  const practiceTasks = useExamStore((s) => s.practiceTasks);
  const settings = useExamStore((s) => s.settings);
  const training = useExamStore((s) => s.training);
  const navigateTo = useExamStore((s) => s.navigateTo);
  const setPracticeIndex = useExamStore((s) => s.setPracticeIndex);
  const finishExam = useExamStore((s) => s.finishExam);
  const exitTrainingToResult = useExamStore((s) => s.exitTrainingToResult);

  const [confirmFinish, setConfirmFinish] = useState(false);

  const isTraining = Boolean(training?.active);
  const activeAnswers = isTraining && training ? training.theoryAnswers : theoryAnswers;
  const activeTasks = isTraining && training ? training.practiceTasks : practiceTasks;

  const theoryStat = countTheoryCompleted(activeAnswers);
  const practiceStat = countPracticeCompleted(activeTasks);

  const practiceUnlocked = isTraining || isPracticeUnlocked(activeAnswers);
  const finalUnlocked = isTraining || isFinalUnlocked(activeAnswers, activeTasks);

  // Position Hero cleanly beside the currently relevant island/stone without covering badges
  let heroLeft = '12.5%';
  let heroTop = '47%';
  if (finalUnlocked) {
    heroLeft = '77%';
    heroTop = '47%';
  } else if (practiceUnlocked) {
    const nextUnsolvedIdx = practiceData.challenges.findIndex((c) => {
      const t = activeTasks[c.id];
      return !t || t.attempts === 0;
    });
    const stoneIdx = nextUnsolvedIdx >= 0 ? nextUnsolvedIdx : 4;
    heroLeft = STONE_POSITIONS[stoneIdx].left;
    heroTop = `calc(${STONE_POSITIONS[stoneIdx].top} - 11%)`;
  }

  const handleOpenTheory = () => {
    playSound('click', settings.soundEnabled);
    navigateTo('theory');
  };

  const handleOpenPractice = (index?: number) => {
    if (!practiceUnlocked) return;
    playSound('click', settings.soundEnabled);
    if (index !== undefined) {
      setPracticeIndex(index);
    }
    navigateTo('practice');
  };

  const handleOpenFinal = () => {
    if (!finalUnlocked) return;
    playSound('click', settings.soundEnabled);
    if (isTraining) {
      exitTrainingToResult();
      return;
    }
    setConfirmFinish(true);
  };

  let guidanceText = 'Начни с острова «Теория»: пройди все 10 вопросов, чтобы открыть Мастерскую Практики!';
  if (finalUnlocked && !isTraining) {
    guidanceText =
      'Замок Финал открыт! Ты можешь завершить экзамен или вернуться к любым вопросам и улучшить результат.';
  } else if (practiceUnlocked && !isTraining) {
    guidanceText =
      'Практика открыта! Пройди все 5 испытаний по Python и собери кристаллы, чтобы открыть Замок.';
  } else if (isTraining) {
    guidanceText = 'Режим тренировки: выбирай любой остров или испытание, чтобы закрепить знания!';
  }

  return (
    <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col items-center px-3 pb-8 pt-1 sm:px-5">
      {/* Interactive Full-Bleed Map Viewport (exact 1672/941 aspect ratio) */}
      <section
        aria-label="Карта мира Python Quest"
        className="relative w-full overflow-hidden rounded-3xl border-2 border-[#364768] bg-night-950 shadow-[0_18px_50px_rgba(6,10,20,0.72)]"
      >
        <div className="relative aspect-[1672/941] w-full">
          <img
            src={assetUrl(WORLD_MAP_PATH)}
            alt="Карта трёх островов: Теория, Практика и Замок Финал"
            className="h-full w-full select-none object-cover"
            draggable={false}
          />

          {/* Island 1: Theory */}
          <button
            type="button"
            onClick={handleOpenTheory}
            style={{ left: '18%', top: '61%' }}
            data-testid="map-node-theory"
            className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-gold-500 bg-parchment-200/95 px-2.5 py-1.5 text-center shadow-[0_6px_18px_rgba(9,15,28,0.6)] transition hover:scale-105 focus-visible:scale-105 sm:px-4 sm:py-2"
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-ink-900 sm:text-base">
              <BookOpen className="h-4 w-4 text-gold-600" />
              <span>Теория</span>
              {theoryStat.attempted >= theoryStat.total && (
                <CheckCircle2 className="h-4 w-4 text-emeraldQuest-600" />
              )}
            </div>
            <div className="text-[11px] font-bold text-ink-700 sm:text-xs">
              {theoryStat.attempted} / {theoryStat.total} вопросов
            </div>
          </button>

          {/* Island 2: Practice Workshop */}
          <button
            type="button"
            onClick={() => handleOpenPractice()}
            disabled={!practiceUnlocked}
            style={{ left: '51%', top: '44%' }}
            data-testid="map-node-practice"
            className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 px-2.5 py-1.5 text-center shadow-[0_6px_18px_rgba(9,15,28,0.65)] transition sm:px-4 sm:py-2 ${
              practiceUnlocked
                ? 'border-emeraldQuest-500 bg-parchment-200/95 text-ink-900 hover:scale-105'
                : 'cursor-not-allowed border-night-600 bg-night-900/90 text-parchment-300/80'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold sm:text-base">
              {practiceUnlocked ? (
                <Code2 className="h-4 w-4 text-emeraldQuest-700" />
              ) : (
                <Lock className="h-4 w-4 text-parchment-300/80" />
              )}
              <span>Практика</span>
              {practiceStat.solved === practiceStat.total && (
                <CheckCircle2 className="h-4 w-4 text-emeraldQuest-600" />
              )}
            </div>
            <div className="text-[11px] font-bold opacity-85 sm:text-xs">
              {practiceUnlocked
                ? `${practiceStat.attempted} / ${practiceStat.total} заданий`
                : 'Откроется после теории'}
            </div>
          </button>

          {/* 5 Stepping Stones along middle island road */}
          {practiceData.challenges.map((ch, idx) => {
            const task = activeTasks[ch.id];
            const pos = STONE_POSITIONS[idx];
            const solved = Boolean(task && !task.dirtySinceCheck && task.crystalEarned);
            const attempted = Boolean(task && task.attempts > 0);
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!practiceUnlocked}
                onClick={() => handleOpenPractice(idx)}
                style={{ left: pos.left, top: pos.top }}
                aria-label={`Практика ${idx + 1}: ${ch.title}${solved ? ' (кристалл собран)' : ''}`}
                title={`${idx + 1}. ${ch.title}`}
                className={`absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-lg transition sm:h-11 sm:w-11 sm:text-sm ${
                  !practiceUnlocked
                    ? 'cursor-not-allowed border-night-600 bg-night-900/85 text-parchment-300/60'
                    : solved
                      ? 'border-emeraldQuest-400 bg-emeraldQuest-700/95 text-white hover:scale-110'
                      : attempted
                        ? 'border-gold-400 bg-gold-500 text-ink-900 hover:scale-110'
                        : 'border-parchment-100 bg-night-850/90 text-gold-300 hover:scale-110'
                }`}
              >
                {solved ? <SpriteIcon name="crystal" size={26} /> : idx + 1}
              </button>
            );
          })}

          {/* Island 3: Final Castle */}
          <button
            type="button"
            onClick={handleOpenFinal}
            disabled={!finalUnlocked}
            style={{ left: '85.5%', top: '47%' }}
            data-testid="map-node-final"
            className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 px-2.5 py-1.5 text-center shadow-[0_6px_18px_rgba(9,15,28,0.65)] transition sm:px-4 sm:py-2 ${
              finalUnlocked
                ? 'border-gold-400 bg-gradient-to-b from-gold-300 to-gold-400 text-ink-900 hover:scale-105'
                : 'cursor-not-allowed border-night-600 bg-night-900/90 text-parchment-300/80'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold sm:text-base">
              {finalUnlocked ? (
                <Crown className="h-4 w-4 text-gold-700" />
              ) : (
                <Lock className="h-4 w-4 text-parchment-300/80" />
              )}
              <span>Финал</span>
            </div>
            <div className="text-[11px] font-bold opacity-85 sm:text-xs">
              {finalUnlocked
                ? isTraining
                  ? 'К результатам'
                  : 'Завершить экзамен'
                : 'После 5 практик'}
            </div>
          </button>

          {/* Animated Hero Marker */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
            style={{ left: heroLeft, top: heroTop }}
            aria-hidden="true"
          >
            <SpriteIcon
              name={settings.avatar}
              className="h-12 w-12 animate-bob drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] sm:h-20 sm:w-20"
            />
          </div>
        </div>
      </section>

      {/* Guidance Bar + Quick Next CTA */}
      <div className="hud-pill mt-4 flex w-full flex-col items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:flex-row">
        <p className="text-center text-sm font-bold text-parchment-100 sm:text-left sm:text-base">
          {guidanceText}
        </p>
        <div className="flex shrink-0 flex-wrap justify-center gap-2.5">
          {!practiceUnlocked && (
            <GameButton variant="gold" size="sm" onClick={handleOpenTheory}>
              К вопросам теории
              <ArrowRight className="h-4 w-4" />
            </GameButton>
          )}
          {practiceUnlocked && !finalUnlocked && (
            <GameButton variant="green" size="sm" onClick={() => handleOpenPractice()}>
              К заданиям практики
              <ArrowRight className="h-4 w-4" />
            </GameButton>
          )}
          {finalUnlocked && (
            <GameButton variant="gold" size="sm" onClick={handleOpenFinal}>
              {isTraining ? 'К результатам экзамена' : 'Завершить и получить PDF'}
              <ArrowRight className="h-4 w-4" />
            </GameButton>
          )}
        </div>
      </div>

      {/* Accessible Navigation List (especially helpful on 390px-768px screens & keyboard users) */}
      <section
        aria-label="Список этапов и заданий"
        className="mt-4 grid w-full gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <button
          type="button"
          onClick={handleOpenTheory}
          className="hud-pill flex min-h-[56px] items-center justify-between rounded-2xl px-4 py-3 text-left transition hover:border-gold-400"
        >
          <div className="flex items-center gap-3">
            <SpriteIcon name="book" size={34} />
            <div>
              <p className="text-sm font-extrabold text-parchment-50">Остров Теория</p>
              <p className="text-xs text-parchment-300">
                Отвечено: {theoryStat.checked}/10
                {theoryStat.skipped > 0 ? ` · Пропущено: ${theoryStat.skipped}` : ''}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-gold-400" />
        </button>

        {practiceData.challenges.map((ch, idx) => {
          const task = activeTasks[ch.id];
          const solved = Boolean(task && !task.dirtySinceCheck && task.crystalEarned);
          const effectiveUnits = task && !task.dirtySinceCheck ? task.units : 0;
          return (
            <button
              key={ch.id}
              type="button"
              disabled={!practiceUnlocked}
              onClick={() => handleOpenPractice(idx)}
              className={`hud-pill flex min-h-[56px] items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                practiceUnlocked
                  ? 'hover:border-emeraldQuest-400'
                  : 'cursor-not-allowed opacity-55'
              }`}
            >
              <div className="flex items-center gap-3">
                {solved ? (
                  <SpriteIcon name="crystal" size={30} />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-night-700 text-xs font-extrabold text-gold-300">
                    {practiceUnlocked ? idx + 1 : <Lock className="h-3.5 w-3.5" />}
                  </span>
                )}
                <div>
                  <p className="text-sm font-extrabold text-parchment-50">
                    {idx + 1}. {ch.title}
                  </p>
                  <p className="text-xs text-parchment-300">
                    {!practiceUnlocked
                      ? 'Откроется после теории'
                      : task?.dirtySinceCheck
                        ? 'Код изменён — проверь снова'
                        : `Балл: ${formatUnits(effectiveUnits)} / 0,8`}
                  </p>
                </div>
              </div>
              {practiceUnlocked && <ArrowRight className="h-4 w-4 text-emeraldQuest-400" />}
            </button>
          );
        })}
      </section>

      <ConfirmModal
        open={confirmFinish}
        title="Завершить экзамен?"
        message="После завершения ты попадёшь в Зал Победителей, сможешь скачать PDF-сертификат, а редактирование ответов экзамена закроется. Готов сдать работу?"
        confirmLabel="Да, завершить экзамен"
        cancelLabel="Ещё проверю ответы"
        confirmVariant="gold"
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          playSound('crystal', settings.soundEnabled);
          finishExam('manual');
        }}
      />
    </main>
  );
}
