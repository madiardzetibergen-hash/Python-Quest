import { useEffect } from 'react';
import { GameButton, type GameButtonVariant } from './GameButton';
import { PaperPanel } from './PaperPanel';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: GameButtonVariant;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Отмена',
  confirmVariant = 'gold',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <PaperPanel className="w-full max-w-md p-6">
        <h2 id="confirm-modal-title" className="text-xl font-extrabold text-ink-900">
          {title}
        </h2>
        <p className="mt-2.5 text-base leading-relaxed text-ink-700">{message}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <GameButton variant="parchment" size="sm" onClick={onCancel}>
            {cancelLabel}
          </GameButton>
          <GameButton variant={confirmVariant} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </GameButton>
        </div>
      </PaperPanel>
    </div>
  );
}
