import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { assetUrl, WELCOME_BG_PATH } from '../game/assets';
import { useExamStore } from '../store/examStore';
import { playSound } from '../utils/sound';

export function Welcome() {
  const submitName = useExamStore((s) => s.submitName);
  const existingName = useExamStore((s) => s.participantName);
  const soundEnabled = useExamStore((s) => s.settings.soundEnabled);

  const [name, setName] = useState(existingName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Введи своё имя, чтобы отправиться в приключение!');
      playSound('error', soundEnabled);
      return;
    }
    setError(null);
    playSound('click', soundEnabled);
    submitName(trimmed);
  };

  return (
    <main
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-night-900 bg-cover bg-center px-4 py-10"
      style={{ backgroundImage: `url(${assetUrl(WELCOME_BG_PATH)})` }}
    >
      {/* Subtle center night-sky radial vignette so gold title pops without dimming the whole artwork */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 52% at 50% 42%, rgba(12, 20, 38, 0.72) 0%, rgba(12, 20, 38, 0.28) 62%, rgba(12, 20, 38, 0.14) 100%)',
        }}
        aria-hidden="true"
      />

      <section className="relative z-10 flex w-full max-w-[540px] flex-col items-center text-center">
        {/* Golden Crown emblem matching approved reference */}
        <svg
          width="54"
          height="36"
          viewBox="0 0 54 36"
          fill="none"
          aria-hidden="true"
          className="mb-3 animate-lantern drop-shadow-[0_4px_10px_rgba(251,203,72,0.55)]"
        >
          <path
            d="M4 28L9 10L20 18L27 4L34 18L45 10L50 28H4Z"
            fill="#FBCB48"
            stroke="#8A5B14"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect
            x="6"
            y="28"
            width="42"
            height="5"
            rx="2.5"
            fill="#FFE07D"
            stroke="#8A5B14"
            strokeWidth="2"
          />
          <circle cx="27" cy="4" r="2.5" fill="#FFF4B8" />
        </svg>

        <h1 className="title-gold-pixel text-3xl leading-[1.35] sm:text-5xl">
          Python
          <br />
          Экзамен
        </h1>

        <p className="mt-4 max-w-md text-base font-bold leading-snug text-parchment-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] sm:text-xl">
          Игровой экзамен по Python для юных разработчиков
        </p>

        <form onSubmit={handleSubmit} className="mt-7 w-full max-w-[420px]" noValidate>
          <label htmlFor="student-name-input" className="sr-only">
            Введи своё имя
          </label>
          <div className="flex items-center rounded-2xl border-2 border-parchment-200/80 bg-night-900/90 p-1.5 shadow-[0_10px_28px_rgba(7,12,24,0.72)] focus-within:border-gold-400">
            <input
              id="student-name-input"
              type="text"
              value={name}
              maxLength={40}
              autoFocus
              autoComplete="name"
              placeholder="Введи своё имя"
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'welcome-name-error' : undefined}
              className="min-h-[48px] w-full bg-transparent px-4 text-lg font-bold text-parchment-50 placeholder:text-parchment-200/60 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Продолжить к инструкции"
              className="game-btn game-btn-gold h-[48px] w-[52px] shrink-0 rounded-xl p-0"
            >
              <ArrowRight className="h-6 w-6 stroke-[2.75]" />
            </button>
          </div>

          {error && (
            <p
              id="welcome-name-error"
              role="alert"
              className="mt-3 rounded-xl border border-coralQuest-400/70 bg-night-950/90 px-3.5 py-2 text-sm font-bold text-coralQuest-400 shadow-lg"
            >
              {error}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
