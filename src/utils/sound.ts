/**
 * Lightweight optional Web Audio API synthesized feedback sounds.
 * Strictly OFF by default per spec; zero external audio assets required.
 */
type SoundKind = 'click' | 'success' | 'crystal' | 'error' | 'warning';

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSound(kind: SoundKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  switch (kind) {
    case 'click':
      playTone(ctx, 520, 0, 0.06, 0.05, 'triangle');
      break;
    case 'success':
      playTone(ctx, 523.25, 0, 0.12, 0.08, 'triangle');
      playTone(ctx, 659.25, 0.09, 0.16, 0.08, 'triangle');
      break;
    case 'crystal':
      playTone(ctx, 523.25, 0, 0.12, 0.08, 'triangle');
      playTone(ctx, 659.25, 0.09, 0.12, 0.08, 'triangle');
      playTone(ctx, 783.99, 0.18, 0.14, 0.09, 'triangle');
      playTone(ctx, 1046.5, 0.28, 0.25, 0.08, 'sine');
      break;
    case 'error':
      playTone(ctx, 280, 0, 0.12, 0.06, 'sine');
      playTone(ctx, 220, 0.1, 0.16, 0.05, 'sine');
      break;
    case 'warning':
      playTone(ctx, 440, 0, 0.12, 0.06, 'sine');
      playTone(ctx, 440, 0.18, 0.12, 0.06, 'sine');
      break;
  }
}
