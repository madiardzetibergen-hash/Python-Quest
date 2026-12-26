import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CornerDownLeft, Terminal as TerminalIcon, XCircle } from 'lucide-react';
import { formatUnits } from '../engine/scoring';
import type { PracticeCheckOutcome, UserRunResult } from '../engine/types';

interface TerminalProps {
  activeTab: 'console' | 'tests';
  onTabChange: (tab: 'console' | 'tests') => void;
  runResult: UserRunResult | null;
  checkOutcome: PracticeCheckOutcome | null;
  dirtySinceCheck: boolean;
  isBusy: boolean;
  presetStdinText: string;
  onPresetStdinChange: (val: string) => void;
  exampleInput: string[];
  onSubmitInteractiveInput: (line: string) => void;
  readOnly?: boolean;
}

export function Terminal({
  activeTab,
  onTabChange,
  runResult,
  checkOutcome,
  dirtySinceCheck,
  isBusy,
  presetStdinText,
  onPresetStdinChange,
  exampleInput,
  onSubmitInteractiveInput,
  readOnly = false,
}: TerminalProps) {
  const [liveInputValue, setLiveInputValue] = useState('');
  const liveInputRef = useRef<HTMLInputElement | null>(null);

  const waitingForInput = runResult?.status === 'need-input' && !readOnly;

  useEffect(() => {
    if (waitingForInput) {
      setLiveInputValue('');
      liveInputRef.current?.focus();
    }
  }, [waitingForInput, runResult?.runId]);

  const handleLiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitingForInput) return;
    const val = liveInputValue;
    setLiveInputValue('');
    onSubmitInteractiveInput(val);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border-2 border-[#2D3B57] bg-[#121A29]">
      {/* Tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#25324B] bg-[#172134] px-3 py-2">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Вывод и тесты">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'console'}
            onClick={() => onTabChange('console')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
              activeTab === 'console'
                ? 'bg-gold-400 text-night-950'
                : 'bg-night-800 text-parchment-200 hover:bg-night-700'
            }`}
          >
            <TerminalIcon className="h-3.5 w-3.5" />
            Терминал
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tests'}
            onClick={() => onTabChange('tests')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
              activeTab === 'tests'
                ? 'bg-emeraldQuest-500 text-night-950'
                : 'bg-night-800 text-parchment-200 hover:bg-night-700'
            }`}
          >
            Тесты
            {checkOutcome && (
              <span className="rounded bg-night-950/30 px-1.5 py-0.5 text-[11px]">
                {checkOutcome.passedCount}/{checkOutcome.totalCount}
              </span>
            )}
          </button>
        </div>

        {dirtySinceCheck && (
          <span className="rounded-lg bg-gold-400/20 px-2.5 py-1 text-xs font-bold text-gold-300">
            Код изменён — нажми «Проверить»
          </span>
        )}
      </div>

      {/* Console Tab */}
      {activeTab === 'console' && (
        <div className="space-y-3 p-3">
          {/* Optional pre-fill stdin box */}
          {!readOnly && (
            <div className="rounded-lg border border-[#283652] bg-[#162033] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="preset-stdin-input"
                  className="text-xs font-bold text-parchment-200/85"
                >
                  Входные данные для input() (по одной строке, необязательно):
                </label>
                <button
                  type="button"
                  onClick={() => onPresetStdinChange(exampleInput.join('\n'))}
                  className="rounded-md border border-gold-400/40 bg-gold-400/15 px-2.5 py-1 text-xs font-bold text-gold-300 hover:bg-gold-400/25"
                >
                  Подставить пример
                </button>
              </div>
              <textarea
                id="preset-stdin-input"
                rows={2}
                value={presetStdinText}
                onChange={(e) => onPresetStdinChange(e.target.value)}
                placeholder="Оставь пустым для интерактивного ввода прямо в терминале, либо впиши значения построчно..."
                className="mt-1.5 w-full resize-y rounded-lg border border-[#324363] bg-night-950 px-2.5 py-1.5 font-mono text-xs text-parchment-50 placeholder:text-parchment-300/40"
              />
            </div>
          )}

          {/* Output screen */}
          <div
            className="min-h-[120px] max-h-[220px] overflow-y-auto rounded-lg border border-[#243049] bg-[#0C1220] p-3 font-mono text-sm leading-relaxed text-parchment-100"
            aria-live="polite"
            data-testid="terminal-output"
          >
            {isBusy && (
              <p className="text-gold-300">Выполняю программу в Python...</p>
            )}

            {!isBusy && !runResult && (
              <p className="text-parchment-300/55">
                Нажми «Запустить», чтобы увидеть вывод программы, или «Проверить» для автотестов.
              </p>
            )}

            {!isBusy && runResult && (
              <>
                {runResult.stdout && (
                  <pre className="whitespace-pre-wrap break-words text-emeraldQuest-400">
                    {runResult.stdout}
                  </pre>
                )}

                {waitingForInput && (
                  <form onSubmit={handleLiveSubmit} className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-gold-300">
                      {runResult.prompt ? `> ${runResult.prompt}` : '> Введи значение:'}
                    </span>
                    <input
                      ref={liveInputRef}
                      type="text"
                      value={liveInputValue}
                      onChange={(e) => setLiveInputValue(e.target.value)}
                      placeholder="Введи и нажми Enter..."
                      aria-label="Интерактивный ввод для input()"
                      className="min-w-[160px] flex-1 rounded-md border border-gold-400 bg-night-900 px-2.5 py-1 font-mono text-sm text-parchment-50"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-gold-400 px-3 py-1 font-sans text-xs font-extrabold text-night-950 hover:bg-gold-300"
                    >
                      Отправить
                      <CornerDownLeft className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}

                {(runResult.status === 'error' || runResult.status === 'timeout') && (
                  <div className="mt-2 rounded-lg border border-coralQuest-500/60 bg-coralQuest-600/20 p-2.5 font-sans">
                    <p className="font-bold text-coralQuest-400">
                      {runResult.friendlyError || 'Произошла ошибка выполнения.'}
                    </p>
                    {runResult.traceback && (
                      <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-parchment-200/85">
                        {runResult.traceback}
                      </pre>
                    )}
                  </div>
                )}

                {runResult.status === 'ok' && !runResult.stdout && (
                  <p className="text-parchment-300/65">
                    Программа завершилась без ошибок (вывода нет).
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Tests Tab */}
      {activeTab === 'tests' && (
        <div className="max-h-[290px] space-y-2.5 overflow-y-auto p-3" data-testid="test-results-panel">
          {isBusy && (
            <p className="font-mono text-sm text-gold-300">Запускаю все 4 проверки в Python...</p>
          )}

          {!isBusy && !checkOutcome && (
            <p className="text-sm text-parchment-300/70">
              Нажми «Проверить», чтобы проверить структуру кода и все 4 тестовых случая.
            </p>
          )}

          {!isBusy && checkOutcome && (
            <>
              {/* AST check feedback */}
              {!checkOutcome.astCheck.passed && (
                <div className="rounded-xl border border-gold-500/70 bg-gold-600/20 p-3 text-sm text-gold-300">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                    <div>
                      <p className="font-extrabold">Нужно дополнить обязательные команды Python:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-parchment-100">
                        {checkOutcome.astCheck.friendlyMessages.map((msg, idx) => (
                          <li key={idx}>{msg}</li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-xs font-semibold text-gold-300/90">
                        Пока не выполнены требования структуры, баллы за задачу не начисляются. Исправь код и нажми «Проверить» снова!
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {checkOutcome.astCheck.passed && (
                <div className="flex items-center justify-between rounded-xl border border-emeraldQuest-500/40 bg-emeraldQuest-700/25 px-3 py-2 text-xs font-bold text-emeraldQuest-400">
                  <span>Обязательные конструкции Python соблюдены</span>
                  <span>Балл за задачу: {formatUnits(checkOutcome.units)} / 0,8</span>
                </div>
              )}

              {/* 4 Individual tests */}
              <div className="space-y-2">
                {checkOutcome.tests.map((tc, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border p-2.5 text-xs ${
                      tc.passed
                        ? 'border-emeraldQuest-500/45 bg-emeraldQuest-700/15'
                        : 'border-coralQuest-500/45 bg-coralQuest-600/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-extrabold text-parchment-50">
                        {tc.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-emeraldQuest-400" />
                        ) : (
                          <XCircle className="h-4 w-4 text-coralQuest-400" />
                        )}
                        Тест {i + 1}: {tc.label}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-extrabold ${
                          tc.passed && checkOutcome.astCheck.passed
                            ? 'bg-emeraldQuest-500/25 text-emeraldQuest-400'
                            : 'bg-night-900/70 text-parchment-300'
                        }`}
                      >
                        {tc.passed && checkOutcome.astCheck.passed
                          ? `+${formatUnits(tc.unitsEarned)}`
                          : '0'}
                      </span>
                    </div>

                    <div className="mt-1.5 grid gap-1 font-mono text-[11px] text-parchment-200/90">
                      <div>
                        <span className="text-parchment-300/60">Вход: </span>
                        {tc.stdin.join(' / ')}
                      </div>
                      <div>
                        <span className="text-parchment-300/60">Ожидалось: </span>
                        <span className="text-emeraldQuest-400">{tc.expectedLines.join(' ↵ ')}</span>
                      </div>
                      {!tc.passed && (
                        <div>
                          <span className="text-parchment-300/60">Получено: </span>
                          <span className="text-coralQuest-400">
                            {tc.actualLines.length > 0 ? tc.actualLines.join(' ↵ ') : '(пусто)'}
                          </span>
                        </div>
                      )}
                    </div>

                    {tc.friendlyError && (
                      <div className="mt-1.5 rounded bg-night-950/75 px-2 py-1.5 text-coralQuest-400">
                        <p className="font-bold">{tc.friendlyError}</p>
                        {tc.traceback && (
                          <p className="mt-0.5 font-mono text-[11px] text-parchment-200/80">
                            {tc.traceback}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
