import type { HeroAvatar, LocationKey } from '../engine/types';

export type StageCommand =
  | {
      type: 'LOAD_CHALLENGE';
      challengeId: string;
      location: LocationKey;
      avatar: HeroAvatar;
      crystalEarned: boolean;
      reducedMotion: boolean;
    }
  | {
      type: 'RUN_REACTION';
      challengeId: string;
      stdout: string;
      status: 'ok' | 'need-input' | 'error' | 'timeout';
    }
  | {
      type: 'CHECK_RESULT';
      challengeId: string;
      allPassed: boolean;
      passedCount: number;
      totalCount: number;
      astPassed: boolean;
    };

type StageListener = (command: StageCommand) => void;

class StageEventBus {
  private listeners = new Set<StageListener>();
  private lastLoadCommand: Extract<StageCommand, { type: 'LOAD_CHALLENGE' }> | null = null;

  public subscribe(listener: StageListener): () => void {
    this.listeners.add(listener);
    if (this.lastLoadCommand) {
      listener(this.lastLoadCommand);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public emit(command: StageCommand): void {
    if (command.type === 'LOAD_CHALLENGE') {
      this.lastLoadCommand = command;
    }
    for (const listener of this.listeners) {
      listener(command);
    }
  }
}

export const stageEvents = new StageEventBus();
