import { useEffect, useState } from 'react';
import { Volume2, VolumeX, Sparkles, RotateCcw, X } from 'lucide-react';
import { useExamStore } from '../store/examStore';
import { ConfirmModal } from './ConfirmModal';
import { GameButton } from './GameButton';
import { PaperPanel } from './PaperPanel';
import { SpriteIcon } from './SpriteIcon';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const settings = useExamStore((s) => s.settings);
  const status = useExamStore((s) => s.status);
  const updateSettings = useExamStore((s) => s.updateSettings);
  const resetExamForRetry = useExamStore((s) => s.resetExamForRetry);

  const [confirmRestart, setConfirmRestart] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmRestart) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, confirmRestart, onClose]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-night-950/75 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <PaperPanel className="w-full max-w-md p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id="settings-modal-title" className="text-xl font-extrabold text-ink-900">
              Настройки игры
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть настройки"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-parchment-500 bg-parchment-100 text-ink-900 hover:bg-parchment-300"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {status === 'in_progress' && (
            <p className="mt-2 rounded-xl bg-parchment-300/70 px-3 py-2 text-xs font-semibold text-ink-700">
              Обрати внимание: открытие настроек не останавливает таймер экзамена.
            </p>
          )}

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
              className="flex min-h-[52px] w-full items-center justify-between rounded-xl border-2 border-parchment-400 bg-parchment-50 px-4 py-2.5 text-left font-bold text-ink-900 hover:border-gold-500"
            >
              <span className="flex items-center gap-2.5">
                {settings.soundEnabled ? (
                  <Volume2 className="h-5 w-5 text-emeraldQuest-700" />
                ) : (
                  <VolumeX className="h-5 w-5 text-ink-500" />
                )}
                Звуковые эффекты
              </span>
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  settings.soundEnabled
                    ? 'bg-emeraldQuest-500/25 text-emeraldQuest-700'
                    : 'bg-parchment-300 text-ink-700'
                }`}
              >
                {settings.soundEnabled ? 'Вкл' : 'Выкл'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
              className="flex min-h-[52px] w-full items-center justify-between rounded-xl border-2 border-parchment-400 bg-parchment-50 px-4 py-2.5 text-left font-bold text-ink-900 hover:border-gold-500"
            >
              <span className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-gold-600" />
                Уменьшить анимации
              </span>
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  settings.reducedMotion
                    ? 'bg-gold-400/40 text-gold-700'
                    : 'bg-parchment-300 text-ink-700'
                }`}
              >
                {settings.reducedMotion ? 'Да' : 'Нет'}
              </span>
            </button>

            <div className="rounded-xl border-2 border-parchment-400 bg-parchment-50 p-3">
              <p className="text-sm font-bold text-ink-900">Персонаж героя</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {(['hero-boy', 'hero-girl'] as const).map((avatarKey) => {
                  const active = settings.avatar === avatarKey;
                  return (
                    <button
                      key={avatarKey}
                      type="button"
                      onClick={() => updateSettings({ avatar: avatarKey })}
                      className={`flex min-h-[56px] items-center gap-2 rounded-xl border-2 px-3 py-1.5 font-bold transition ${
                        active
                          ? 'border-gold-600 bg-gold-300/35 text-ink-900'
                          : 'border-parchment-400 bg-parchment-100 text-ink-700 hover:border-gold-400'
                      }`}
                    >
                      <SpriteIcon name={avatarKey} size={40} />
                      <span className="text-sm">
                        {avatarKey === 'hero-boy' ? 'Герой' : 'Героиня'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-parchment-400 pt-4">
            <GameButton
              variant="danger"
              size="sm"
              onClick={() => setConfirmRestart(true)}
            >
              <RotateCcw className="h-4 w-4" />
              Выйти / начать заново
            </GameButton>
            <GameButton variant="gold" size="sm" onClick={onClose}>
              Готово
            </GameButton>
          </div>
        </PaperPanel>
      </div>

      <ConfirmModal
        open={confirmRestart}
        title="Начать экзамен заново?"
        message="Текущий прогресс, ответы и код будут очищены, и ты вернёшься на стартовый экран ввода имени."
        confirmLabel="Да, начать заново"
        confirmVariant="danger"
        onCancel={() => setConfirmRestart(false)}
        onConfirm={() => {
          setConfirmRestart(false);
          onClose();
          resetExamForRetry();
        }}
      />
    </>
  );
}
