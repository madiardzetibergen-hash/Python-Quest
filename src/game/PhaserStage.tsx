import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { HeroAvatar, LocationKey } from '../engine/types';
import { PracticeScene } from './PracticeScene';
import { stageEvents } from './events';

interface PhaserStageProps {
  challengeId: string;
  location: LocationKey;
  avatar: HeroAvatar;
  crystalEarned: boolean;
  reducedMotion: boolean;
  accessibleSummary: string;
}

export function PhaserStage({
  challengeId,
  location,
  avatar,
  crystalEarned,
  reducedMotion,
  accessibleSummary,
}: PhaserStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width: 640,
      height: 380,
      parent,
      backgroundColor: '#121D33',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [PracticeScene],
      audio: { noAudio: true },
      banner: false,
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    stageEvents.emit({
      type: 'LOAD_CHALLENGE',
      challengeId,
      location,
      avatar,
      crystalEarned,
      reducedMotion,
    });
  }, [challengeId, location, avatar, crystalEarned, reducedMotion]);

  return (
    <div className="phaser-stage relative w-full overflow-hidden rounded-2xl border-2 border-[#3A4A68] bg-night-950 shadow-xl">
      <div
        ref={containerRef}
        className="aspect-[640/380] w-full"
        aria-hidden="true"
      />
      <p className="sr-only" role="status" aria-live="polite">
        {accessibleSummary}
      </p>
    </div>
  );
}
