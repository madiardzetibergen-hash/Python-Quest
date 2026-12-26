import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { HUD } from './components/HUD';
import { SettingsModal } from './components/SettingsModal';
import { pythonClient } from './engine/pythonClient';
import { Practice } from './pages/Practice';
import { Result } from './pages/Result';
import { Tutorial } from './pages/Tutorial';
import { Welcome } from './pages/Welcome';
import { WorldMap } from './pages/WorldMap';
import { Theory } from './pages/Theory';
import { useExamStore } from './store/examStore';
import { playSound } from './utils/sound';
import {
  detectTimerWarning,
  getRemainingMs,
  getTimerWarningMessage,
} from './utils/timer';

export default function App() {
  const currentPage = useExamStore((s) => s.currentPage);
  const status = useExamStore((s) => s.status);
  const deadlineAt = useExamStore((s) => s.deadlineAt);
  const warningsShown = useExamStore((s) => s.warningsShown);
  const settings = useExamStore((s) => s.settings);
  const trainingActive = useExamStore((s) => Boolean(s.training?.active));

  const checkDeadlineExpiration = useExamStore((s) => s.checkDeadlineExpiration);
  const markWarningShown = useExamStore((s) => s.markWarningShown);

  const [remainingMs, setRemainingMs] = useState<number>(() => getRemainingMs(deadlineAt));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync reduced-motion class on root container
  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [settings.reducedMotion]);

  // Warm up local Pyodide automatically after reload if exam or training is active
  useEffect(() => {
    if (status === 'in_progress' || trainingActive) {
      void pythonClient.ensureReady().catch(() => undefined);
    }
  }, [status, trainingActive]);

  // Global absolute-deadline timer (survives reload & page switches, auto-finishes once at 00:00)
  useEffect(() => {
    if (status !== 'in_progress' || deadlineAt === null) {
      setRemainingMs(getRemainingMs(deadlineAt));
      return;
    }

    const tick = () => {
      const rem = getRemainingMs(deadlineAt, Date.now());
      setRemainingMs(rem);

      if (rem <= 0) {
        const expired = checkDeadlineExpiration();
        if (expired) {
          setToastMessage('Время экзамена (60:00) вышло! Все твои баллы сохранены.');
          playSound('warning', settings.soundEnabled);
        }
        return;
      }

      const warnKey = detectTimerWarning(rem, useExamStore.getState().warningsShown);
      if (warnKey) {
        markWarningShown(warnKey);
        setToastMessage(getTimerWarningMessage(warnKey));
        playSound('warning', settings.soundEnabled);
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [status, deadlineAt, checkDeadlineExpiration, markWarningShown, settings.soundEnabled, warningsShown]);

  // Auto-dismiss warning toast after 9 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 9000);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  const showHud =
    currentPage === 'map' || currentPage === 'theory' || currentPage === 'practice';

  // Route guard fallback: if finished and not in training, always show Result
  const effectivePage =
    status === 'finished' && !trainingActive && currentPage !== 'welcome'
      ? 'result'
      : currentPage;

  return (
    <div className="flex min-h-screen flex-col bg-night-900 text-parchment-100">
      {showHud && (
        <HUD remainingMs={remainingMs} onOpenSettings={() => setSettingsOpen(true)} />
      )}

      {/* Non-blocking timer warning banner */}
      {toastMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-4 right-4 z-50 flex max-w-md items-start gap-3 rounded-2xl border-2 border-gold-400 bg-night-900/95 px-4 py-3 text-sm font-bold text-parchment-50 shadow-2xl"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold-400" />
          <p className="flex-1">{toastMessage}</p>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Скрыть уведомление"
            className="rounded-lg p-1 text-parchment-300 hover:bg-night-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {effectivePage === 'welcome' && <Welcome />}
      {effectivePage === 'tutorial' && <Tutorial />}
      {effectivePage === 'map' && <WorldMap />}
      {effectivePage === 'theory' && <Theory />}
      {effectivePage === 'practice' && <Practice />}
      {effectivePage === 'result' && <Result />}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
