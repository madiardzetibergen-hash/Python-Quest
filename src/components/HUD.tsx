import { BookOpen, Clock, Code2, Map, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import {
  calculateTotalUnits,
  countPracticeCompleted,
  formatScoreOutOf12,
} from '../engine/scoring';
import { useExamStore } from '../store/examStore';
import { formatClock } from '../utils/timer';
import { ProgressBar } from './ProgressBar';
import { SpriteIcon } from './SpriteIcon';

interface HUDProps {
  remainingMs: number;
  onOpenSettings: () => void;
}

export function HUD({ remainingMs, onOpenSettings }: HUDProps) {
  const participantName = useExamStore((s) => s.participantName);
  const currentPage = useExamStore((s) => s.currentPage);
  const questionIndex = useExamStore((s) => s.questionIndex);
  const practiceIndex = useExamStore((s) => s.practiceIndex);
  const theoryAnswers = useExamStore((s) => s.theoryAnswers);
  const practiceTasks = useExamStore((s) => s.practiceTasks);
  const settings = useExamStore((s) => s.settings);
  const status = useExamStore((s) => s.status);
  const training = useExamStore((s) => s.training);
  const navigateTo = useExamStore((s) => s.navigateTo);
  const exitTrainingToResult = useExamStore((s) => s.exitTrainingToResult);
  const updateSettings = useExamStore((s) => s.updateSettings);

  const isTraining = Boolean(training?.active);
  const activeAnswers = isTraining && training ? training.theoryAnswers : theoryAnswers;
  const activeTasks = isTraining && training ? training.practiceTasks : practiceTasks;

  const { totalUnits } = calculateTotalUnits(activeAnswers, activeTasks);
  const { crystals } = countPracticeCompleted(activeTasks);

  const isUrgent = !isTraining && status === 'in_progress' && remainingMs <= 5 * 60 * 1000;
  const isCaution = !isTraining && status === 'in_progress' && remainingMs <= 10 * 60 * 1000 && !isUrgent;

  return (
    <header className="sticky top-0 z-30 w-full">
      {isTraining && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emeraldQuest-500/40 bg-emeraldQuest-700/95 px-4 py-1.5 text-sm font-bold text-parchment-50">
          <span>
            Режим тренировки после экзамена — твой исходный экзаменационный результат сохранён отдельно!
          </span>
          <button
            type="button"
            onClick={exitTrainingToResult}
            className="rounded-lg border border-parchment-200/40 bg-night-900/50 px-3 py-1 text-xs font-extrabold text-gold-300 hover:bg-night-900"
          >
            К результатам экзамена →
          </button>
        </div>
      )}

      <div className="mx-auto flex min-h-[68px] max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Left: Player badge */}
        <div className="hud-pill flex items-center gap-2.5 rounded-2xl px-3 py-1.5">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-gold-400/50 bg-night-950">
            <SpriteIcon name={settings.avatar} size={38} label="Аватар героя" />
          </div>
          <div className="leading-tight">
            <div className="max-w-[130px] truncate text-sm font-extrabold text-parchment-50 sm:max-w-[180px]">
              {participantName || 'Юный разработчик'}
            </div>
            <div className="mt-0.5 flex items-center gap-3 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1 text-gold-400" title="Текущие баллы">
                <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                {formatScoreOutOf12(totalUnits)}
              </span>
              <span
                className="inline-flex items-center gap-1 text-emeraldQuest-400"
                title="Собранные кристаллы"
              >
                <SpriteIcon name="crystal" size={16} />
                {crystals.length}/5
              </span>
            </div>
          </div>
        </div>

        {/* Center: Progress / Map navigation */}
        <div className="order-3 flex w-full items-center justify-center gap-2 sm:order-2 sm:w-auto">
          {currentPage === 'theory' && (
            <div className="hud-pill flex w-full max-w-[380px] items-center gap-3 rounded-2xl px-3.5 py-2 sm:w-auto">
              <BookOpen className="h-5 w-5 shrink-0 text-gold-400" />
              <span className="whitespace-nowrap text-sm font-extrabold text-parchment-50">
                Теория {questionIndex + 1} / 10
              </span>
              <ProgressBar
                value={questionIndex + 1}
                max={10}
                tone="gold"
                label="Прогресс теории"
                className="w-28 sm:w-36"
              />
            </div>
          )}

          {currentPage === 'practice' && (
            <div className="hud-pill flex w-full max-w-[380px] items-center gap-3 rounded-2xl px-3.5 py-2 sm:w-auto">
              <Code2 className="h-5 w-5 shrink-0 text-emeraldQuest-400" />
              <span className="whitespace-nowrap text-sm font-extrabold text-parchment-50">
                Практика {practiceIndex + 1} / 5
              </span>
              <ProgressBar
                value={practiceIndex + 1}
                max={5}
                tone="green"
                label="Прогресс практики"
                className="w-28 sm:w-36"
              />
            </div>
          )}

          {(currentPage === 'theory' || currentPage === 'practice') && (
            <button
              type="button"
              onClick={() => navigateTo('map')}
              className="hud-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 py-2 text-sm font-extrabold text-parchment-100 transition hover:border-gold-400 hover:text-gold-300"
            >
              <Map className="h-4 w-4 text-gold-400" />
              <span>Карта</span>
            </button>
          )}
        </div>

        {/* Right: Timer + Mute + Settings */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          {!isTraining && (
            <div
              className={`hud-pill flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 py-1.5 font-mono text-base font-bold ${
                isUrgent
                  ? 'border-coralQuest-400 bg-coralQuest-600/30 text-coralQuest-400'
                  : isCaution
                    ? 'border-gold-400 text-gold-300'
                    : 'text-parchment-50'
              }`}
              aria-label={`Оставшееся время: ${formatClock(remainingMs)}`}
              data-testid="exam-timer"
            >
              <Clock className="h-4 w-4 shrink-0" />
              <span>{formatClock(remainingMs)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            aria-label={settings.soundEnabled ? 'Выключить звук' : 'Включить звук'}
            title={settings.soundEnabled ? 'Выключить звук' : 'Включить звук'}
            className="hud-pill flex h-11 w-11 items-center justify-center rounded-2xl text-parchment-100 transition hover:border-gold-400 hover:text-gold-300"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-5 w-5 text-emeraldQuest-400" />
            ) : (
              <VolumeX className="h-5 w-5 text-parchment-300/70" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Открыть настройки"
            title="Настройки"
            className="hud-pill flex h-11 w-11 items-center justify-center rounded-2xl text-parchment-100 transition hover:border-gold-400 hover:text-gold-300"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
