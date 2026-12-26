import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Lightbulb,
  SkipForward,
} from 'lucide-react';
import { GameButton } from '../components/GameButton';
import { PaperPanel } from '../components/PaperPanel';
import { SpriteIcon } from '../components/SpriteIcon';
import { theoryData } from '../data/examData';
import { formatUnits, QUESTION_MAX_UNITS } from '../engine/scoring';
import { assetUrl, WELCOME_BG_PATH } from '../game/assets';
import { useExamStore } from '../store/examStore';
import { playSound } from '../utils/sound';

export function Theory() {
  const questionIndex = useExamStore((s) => s.questionIndex);
  const theoryAnswers = useExamStore((s) => s.theoryAnswers);
  const training = useExamStore((s) => s.training);
  const settings = useExamStore((s) => s.settings);
  const status = useExamStore((s) => s.status);

  const setQuestionIndex = useExamStore((s) => s.setQuestionIndex);
  const setTheoryDraft = useExamStore((s) => s.setTheoryDraft);
  const checkTheoryAnswer = useExamStore((s) => s.checkTheoryAnswer);
  const skipTheoryQuestion = useExamStore((s) => s.skipTheoryQuestion);
  const markTheoryHintUsed = useExamStore((s) => s.markTheoryHintUsed);
  const navigateTo = useExamStore((s) => s.navigateTo);

  const isTraining = Boolean(training?.active);
  const readOnly = status === 'finished' && !isTraining;
  const activeAnswers = isTraining && training ? training.theoryAnswers : theoryAnswers;

  const question = theoryData.questions[questionIndex];
  const answer = activeAnswers[question.id];

  const [showHint, setShowHint] = useState(false);
  const [coinBurstKey, setCoinBurstKey] = useState(0);

  useEffect(() => {
    setShowHint(Boolean(answer?.hintUsed));
  }, [question.id, answer?.hintUsed]);

  const hasDraft =
    question.type === 'choice'
      ? answer.selectedIndex !== null
      : answer.freeText.trim().length > 0;

  const handleCheck = () => {
    if (readOnly) return;
    checkTheoryAnswer(question.id);
    // Peek updated units directly from store
    const updatedStore = useExamStore.getState();
    const updatedMap =
      updatedStore.training?.active && updatedStore.training
        ? updatedStore.training.theoryAnswers
        : updatedStore.theoryAnswers;
    const updated = updatedMap[question.id];
    if (updated && updated.units > 0) {
      setCoinBurstKey((k) => k + 1);
      playSound('success', settings.soundEnabled);
    } else {
      playSound('error', settings.soundEnabled);
    }
  };

  const handleRevealHint = () => {
    setShowHint(true);
    markTheoryHintUsed(question.id);
    playSound('click', settings.soundEnabled);
  };

  const handleSkip = () => {
    if (!readOnly && answer.status !== 'checked') {
      skipTheoryQuestion(question.id);
    }
    playSound('click', settings.soundEnabled);
    if (questionIndex < theoryData.questions.length - 1) {
      setQuestionIndex(questionIndex + 1);
    } else {
      navigateTo('map');
    }
  };

  const handleNext = () => {
    if (!readOnly) {
      if (hasDraft && answer.status !== 'checked') {
        checkTheoryAnswer(question.id);
      } else if (!hasDraft && answer.status === 'unanswered') {
        skipTheoryQuestion(question.id);
      }
    }
    playSound('click', settings.soundEnabled);
    if (questionIndex < theoryData.questions.length - 1) {
      setQuestionIndex(questionIndex + 1);
    } else {
      navigateTo('map');
    }
  };

  const handleBack = () => {
    playSound('click', settings.soundEnabled);
    if (questionIndex > 0) {
      setQuestionIndex(questionIndex - 1);
    } else {
      navigateTo('map');
    }
  };

  return (
    <main
      className="relative flex flex-1 flex-col items-center bg-night-900 bg-cover bg-center px-3 pb-8 pt-2 sm:px-5"
      style={{ backgroundImage: `url(${assetUrl(WELCOME_BG_PATH)})` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-night-950/76" aria-hidden="true" />

      <div className="relative z-10 flex w-full max-w-[860px] flex-col items-center">
        {/* Stepper pills 1..10 */}
        <nav
          aria-label="Навигация по вопросам теории"
          className="mb-3 flex flex-wrap justify-center gap-1.5"
        >
          {theoryData.questions.map((q, idx) => {
            const st = activeAnswers[q.id];
            const isCurrent = idx === questionIndex;
            let pillClass =
              'border-night-600 bg-night-850/90 text-parchment-200 hover:border-gold-400';
            if (isCurrent) {
              pillClass = 'border-gold-300 bg-gold-400 text-ink-900 scale-105';
            } else if (st?.status === 'checked' && st.units >= QUESTION_MAX_UNITS) {
              pillClass = 'border-emeraldQuest-500 bg-emeraldQuest-700/85 text-white';
            } else if (st?.status === 'checked' && st.units > 0) {
              pillClass = 'border-gold-500 bg-gold-600/80 text-white';
            } else if (st?.status === 'checked') {
              pillClass = 'border-coralQuest-400 bg-coralQuest-600/75 text-white';
            } else if (st?.status === 'skipped') {
              pillClass = 'border-parchment-400/60 bg-night-700 text-parchment-200';
            }
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuestionIndex(idx)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Вопрос ${idx + 1}${st?.status === 'skipped' ? ' (пропущен)' : ''}`}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 text-xs font-extrabold transition sm:h-10 sm:w-10 sm:text-sm ${pillClass}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </nav>

        {/* Main Parchment Question Card */}
        <PaperPanel className="w-full p-4 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start">
            {/* Wizard NPC matching 01_detailed_ui_reference.png */}
            <div className="relative flex shrink-0 items-center justify-center md:w-[148px] md:flex-col">
              <div className="relative flex h-20 w-20 items-center justify-center md:h-32 md:w-32">
                <SpriteIcon
                  name="wizard"
                  className="h-full w-full animate-bob"
                  label="Волшебник Леса Знаний"
                />
                {coinBurstKey > 0 && (
                  <div
                    key={coinBurstKey}
                    className="pointer-events-none absolute -top-2 right-0 animate-coin-pop"
                    aria-hidden="true"
                  >
                    <SpriteIcon name="coin" size={34} />
                  </div>
                )}
              </div>
              <div className="ml-3 text-left md:ml-0 md:mt-2 md:text-center">
                <span className="inline-block rounded-lg bg-parchment-300 px-2.5 py-1 text-xs font-extrabold text-ink-900">
                  Вопрос {questionIndex + 1} / {theoryData.questions.length}
                </span>
                <p className="mt-1 text-xs font-bold text-ink-500">
                  {question.type === 'choice' ? 'Выбор ответа' : 'Свободный ответ'} · 0,8 б.
                </p>
              </div>
            </div>

            {/* Question Body */}
            <div className="flex-1">
              <h1 className="text-lg font-extrabold leading-snug text-ink-900 sm:text-xl">
                {question.prompt}
              </h1>

              {question.code && (
                <pre className="mt-2.5 overflow-x-auto rounded-xl border-2 border-[#2D3B57] bg-[#161F30] px-3.5 py-2.5 font-mono text-sm leading-snug text-parchment-50">
                  <code>{question.code}</code>
                </pre>
              )}

              {/* Choice Question */}
              {question.type === 'choice' && (
                <div className="mt-3 space-y-2" role="radiogroup" aria-label="Варианты ответа">
                  {question.options.map((opt, idx) => {
                    const selected = answer.selectedIndex === idx;
                    const checkedCorrect =
                      answer.status === 'checked' && selected && answer.evaluation?.isCorrect;
                    const checkedWrong =
                      answer.status === 'checked' && selected && !answer.evaluation?.isCorrect;

                    let cardStyle =
                      'border-parchment-400 bg-parchment-50 text-ink-900 hover:border-gold-500';
                    if (checkedCorrect) {
                      cardStyle =
                        'border-emeraldQuest-600 bg-emeraldQuest-400/25 text-ink-900';
                    } else if (checkedWrong) {
                      cardStyle = 'border-coralQuest-500 bg-coralQuest-400/20 text-ink-900';
                    } else if (selected) {
                      cardStyle =
                        'border-gold-600 bg-gradient-to-r from-gold-300/60 to-gold-400/35 text-ink-900 shadow-sm';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={readOnly}
                        onClick={() => {
                          playSound('click', settings.soundEnabled);
                          setTheoryDraft(question.id, { selectedIndex: idx });
                        }}
                        className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl border-2 px-4 py-2 text-left text-base font-bold transition ${cardStyle}`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected
                              ? 'border-ink-900 bg-gold-400'
                              : 'border-parchment-500 bg-white'
                          }`}
                        >
                          {selected && <span className="h-2.5 w-2.5 rounded-full bg-ink-900" />}
                        </span>
                        <span className="font-mono text-[15px] sm:font-sans sm:text-base">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Free Response Question */}
              {question.type === 'free' && (
                <div className="mt-4">
                  <label htmlFor={`free-answer-${question.id}`} className="sr-only">
                    Твой ответ своими словами
                  </label>
                  <textarea
                    id={`free-answer-${question.id}`}
                    rows={4}
                    disabled={readOnly}
                    value={answer.freeText}
                    onChange={(e) => setTheoryDraft(question.id, { freeText: e.target.value })}
                    placeholder="Напиши свой ответ своими словами..."
                    className="w-full resize-y rounded-xl border-2 border-parchment-400 bg-parchment-50 p-3.5 text-base font-semibold text-ink-900 placeholder:text-ink-500/70 focus:border-gold-600 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs font-semibold text-ink-500">
                    Не нужно писать дословно — главное объяснить смысл понятно. Спорные ответы
                    дополнительно проверит преподаватель.
                  </p>
                </div>
              )}

              {/* Hint Button & Box */}
              <div className="mt-4">
                {!showHint ? (
                  <button
                    type="button"
                    onClick={handleRevealHint}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-parchment-500 bg-parchment-100 px-3.5 py-1.5 text-sm font-extrabold text-ink-900 hover:border-gold-600 hover:bg-gold-300/30"
                  >
                    <Lightbulb className="h-4 w-4 text-gold-600" />
                    Нужна подсказка? (без штрафа)
                  </button>
                ) : (
                  <div className="rounded-xl border-2 border-gold-500/65 bg-gold-300/25 p-3 text-sm text-ink-900">
                    <div className="flex items-start gap-2">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                      <div>
                        <span className="font-extrabold">Подсказка: </span>
                        <span>{question.hint}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Feedback after Check */}
              {answer.status === 'checked' && answer.evaluation && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="theory-feedback"
                  className={`mt-4 rounded-xl border-2 p-3.5 text-sm ${
                    answer.evaluation.isCorrect
                      ? 'border-emeraldQuest-600 bg-emeraldQuest-400/20 text-ink-900'
                      : answer.evaluation.isPartial
                        ? 'border-gold-600 bg-gold-300/35 text-ink-900'
                        : 'border-coralQuest-500 bg-coralQuest-400/15 text-ink-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold">
                      {answer.evaluation.isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emeraldQuest-700" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-gold-700" />
                      )}
                      {answer.evaluation.isPreliminary
                        ? `Предварительный балл: ${formatUnits(answer.units)} / 0,8`
                        : `Балл за вопрос: ${formatUnits(answer.units)} / 0,8`}
                    </span>

                    {answer.evaluation.needsManualReview && (
                      <span className="rounded-lg bg-gold-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                        На проверку преподавателя
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 leading-relaxed">{answer.evaluation.feedback}</p>
                </div>
              )}

              {answer.status === 'skipped' && (
                <p className="mt-3 text-xs font-bold text-ink-500">
                  Этот вопрос был отмечен как пропущенный. Ты можешь ответить на него сейчас!
                </p>
              )}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-parchment-400 pt-3.5">
            <GameButton variant="dark" size="sm" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              {questionIndex === 0 ? 'На карту' : 'Назад'}
            </GameButton>

            <div className="flex flex-wrap items-center gap-2.5">
              {!readOnly && answer.status !== 'checked' && (
                <GameButton variant="parchment" size="sm" onClick={handleSkip}>
                  <SkipForward className="h-4 w-4" />
                  Пропустить
                </GameButton>
              )}

              {!readOnly && (
                <GameButton
                  variant="green"
                  size="sm"
                  disabled={!hasDraft}
                  onClick={handleCheck}
                  data-testid="theory-check-button"
                >
                  <Check className="h-4 w-4 stroke-[2.75]" />
                  {answer.status === 'checked' ? 'Проверить снова' : 'Проверить'}
                </GameButton>
              )}

              <GameButton
                variant="gold"
                size="sm"
                onClick={handleNext}
                data-testid="theory-next-button"
              >
                {questionIndex < theoryData.questions.length - 1 ? 'Далее' : 'На карту'}
                <ArrowRight className="h-4 w-4" />
              </GameButton>
            </div>
          </div>
        </PaperPanel>
      </div>
    </main>
  );
}
