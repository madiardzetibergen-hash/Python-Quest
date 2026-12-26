import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Loader2,
  Play,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { GameButton } from '../components/GameButton';
import { PaperPanel } from '../components/PaperPanel';
import { SpriteIcon } from '../components/SpriteIcon';
import { pythonClient } from '../engine/pythonClient';
import type { PyodideRuntimeStatus } from '../engine/types';
import { assetUrl, WELCOME_BG_PATH } from '../game/assets';
import { useExamStore } from '../store/examStore';
import { playSound } from '../utils/sound';

export function Tutorial() {
  const participantName = useExamStore((s) => s.participantName);
  const settings = useExamStore((s) => s.settings);
  const startExam = useExamStore((s) => s.startExam);
  const navigateTo = useExamStore((s) => s.navigateTo);
  const updateSettings = useExamStore((s) => s.updateSettings);

  const [pyStatus, setPyStatus] = useState<PyodideRuntimeStatus>(
    () => pythonClient.getStatus().status,
  );
  const [pyError, setPyError] = useState<string | null>(
    () => pythonClient.getStatus().errorMessage,
  );

  useEffect(() => {
    const unsub = pythonClient.subscribe((status, err) => {
      setPyStatus(status);
      setPyError(err);
    });
    void pythonClient.ensureReady().catch(() => undefined);
    return unsub;
  }, []);

  const handleStart = () => {
    if (pyStatus !== 'ready') return;
    playSound('success', settings.soundEnabled);
    startExam();
  };

  return (
    <main
      className="relative flex min-h-screen w-full items-center justify-center bg-night-900 bg-cover bg-center px-4 py-6 sm:py-10"
      style={{ backgroundImage: `url(${assetUrl(WELCOME_BG_PATH)})` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-night-950/72" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[820px]">
        <PaperPanel className="p-5 sm:p-8">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            {/* Hero preview + quick avatar selector */}
            <div className="flex shrink-0 flex-col items-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-2xl border-2 border-parchment-500 bg-night-900/90 shadow-inner">
                <SpriteIcon
                  name={settings.avatar}
                  size={116}
                  className="animate-bob"
                  label="Персонаж героя"
                />
              </div>
              <div className="mt-2.5 flex gap-1.5" role="group" aria-label="Выбор героя">
                {(['hero-boy', 'hero-girl'] as const).map((avatarKey) => {
                  const active = settings.avatar === avatarKey;
                  return (
                    <button
                      key={avatarKey}
                      type="button"
                      onClick={() => updateSettings({ avatar: avatarKey })}
                      className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                        active
                          ? 'border-gold-600 bg-gold-400 text-ink-900'
                          : 'border-parchment-500 bg-parchment-50 text-ink-700 hover:border-gold-500'
                      }`}
                    >
                      {avatarKey === 'hero-boy' ? 'Герой' : 'Героиня'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instructions content */}
            <div className="flex-1 text-left">
              <p className="text-xs font-extrabold uppercase tracking-wider text-gold-700">
                Инструкция и правила приключения
              </p>
              <h1 className="mt-1 text-2xl font-extrabold text-ink-900 sm:text-3xl">
                Привет, {participantName}!
              </h1>
              <p className="mt-2 text-base leading-relaxed text-ink-700">
                Замок Python потерял <strong>5 магических кристаллов</strong>. Пройди Лес Знаний
                и Мастерскую Кода, чтобы вернуть их и войти в Зал Победителей!
              </p>

              {/* 4 key rules */}
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5 rounded-xl border border-parchment-400 bg-parchment-50 p-3">
                  <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                  <div className="text-sm">
                    <p className="font-extrabold text-ink-900">10 вопросов теории</p>
                    <p className="text-ink-700">Выбор варианта и ответ своими словами (до 8 баллов).</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-parchment-400 bg-parchment-50 p-3">
                  <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-emeraldQuest-700" />
                  <div className="text-sm">
                    <p className="font-extrabold text-ink-900">5 заданий практики</p>
                    <p className="text-ink-700">Настоящий Python, тесты и 5 кристаллов (до 4 баллов).</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-parchment-400 bg-parchment-50 p-3">
                  <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                  <div className="text-sm">
                    <p className="font-extrabold text-ink-900">Максимум 12 баллов</p>
                    <p className="text-ink-700">Проходной — 7 баллов. PDF-сертификат получат все!</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-parchment-400 bg-parchment-50 p-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-night-700" />
                  <div className="text-sm">
                    <p className="font-extrabold text-ink-900">60 минут на всё</p>
                    <p className="text-ink-700">Таймер начнётся только после кнопки «Начать экзамен».</p>
                  </div>
                </div>
              </div>

              <p className="mt-3 text-xs font-bold text-emeraldQuest-700">
                Попытки не ограничены, подсказки не снижают оценку, а к любому вопросу можно вернуться!
              </p>
            </div>
          </div>

          {/* Python Runtime Readiness Banner (loaded before timer starts!) */}
          <div className="mt-5 rounded-xl border-2 border-parchment-400 bg-night-900 px-4 py-3 text-parchment-50">
            {pyStatus === 'ready' && (
              <div className="flex items-center gap-2.5 text-sm font-bold text-emeraldQuest-400">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>Python готов к работе! Можно начинать экзамен.</span>
              </div>
            )}

            {(pyStatus === 'loading' || pyStatus === 'idle') && (
              <div className="flex items-center gap-2.5 text-sm font-bold text-gold-300">
                <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                <span>
                  Подготавливаем настоящий Python (Pyodide) в браузере... Таймер ещё не запущен.
                </span>
              </div>
            )}

            {pyStatus === 'error' && (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="flex items-start gap-2 font-bold text-coralQuest-400">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>
                    Не удалось загрузить Python: {pyError || 'проверь локальные файлы pyodide.'}
                  </span>
                </div>
                <GameButton
                  variant="gold"
                  size="sm"
                  onClick={() => void pythonClient.retryInit().catch(() => undefined)}
                >
                  <RefreshCw className="h-4 w-4" />
                  Повторить загрузку
                </GameButton>
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <GameButton variant="parchment" onClick={() => navigateTo('welcome')}>
              <ArrowLeft className="h-5 w-5" />
              Изменить имя
            </GameButton>

            <GameButton
              variant="gold"
              size="lg"
              disabled={pyStatus !== 'ready'}
              onClick={handleStart}
              data-testid="start-exam-button"
            >
              <Play className="h-5 w-5 fill-current" />
              Начать экзамен
            </GameButton>
          </div>
        </PaperPanel>
      </div>
    </main>
  );
}
