import { Lightbulb, X } from 'lucide-react';
import { GameButton } from './GameButton';
import { PaperPanel } from './PaperPanel';

interface HintDialogProps {
  open: boolean;
  hints: string[];
  revealedCount: number;
  onRevealNext: () => void;
  onClose: () => void;
}

const HINT_STAGE_TITLES = ['Подсказка 1 — Идея', 'Подсказка 2 — Структура', 'Подсказка 3 — Пример шага'];

export function HintDialog({
  open,
  hints,
  revealedCount,
  onRevealNext,
  onClose,
}: HintDialogProps) {
  if (!open) return null;

  const canRevealMore = revealedCount < hints.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-night-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hint-dialog-title"
    >
      <PaperPanel className="w-full max-w-lg p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-6 w-6 text-gold-600" />
            <h2 id="hint-dialog-title" className="text-xl font-extrabold text-ink-900">
              Подсказки мастера Python
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть подсказки"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-parchment-500 bg-parchment-100 text-ink-900 hover:bg-parchment-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1.5 text-sm font-semibold text-emeraldQuest-700">
          Подсказки бесплатные и никогда не снижают твой балл!
        </p>

        <div className="mt-4 space-y-3">
          {hints.slice(0, revealedCount).map((hint, idx) => (
            <div
              key={idx}
              className="rounded-xl border-2 border-gold-500/60 bg-parchment-50 p-3.5"
            >
              <p className="text-xs font-extrabold uppercase tracking-wide text-gold-700">
                {HINT_STAGE_TITLES[idx] ?? `Подсказка ${idx + 1}`}
              </p>
              <p className="mt-1 text-base leading-relaxed text-ink-900">{hint}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {canRevealMore ? (
            <GameButton variant="parchment" size="sm" onClick={onRevealNext}>
              Открыть подсказку {revealedCount + 1} из {hints.length}
            </GameButton>
          ) : (
            <span className="text-xs font-bold text-ink-500">
              Все подсказки для этого задания открыты.
            </span>
          )}
          <GameButton variant="gold" size="sm" onClick={onClose}>
            Понятно, возвращаюсь к коду
          </GameButton>
        </div>
      </PaperPanel>
    </div>
  );
}
