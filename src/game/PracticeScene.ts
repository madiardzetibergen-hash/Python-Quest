import Phaser from 'phaser';
import type { HeroAvatar, LocationKey } from '../engine/types';
import {
  assetUrl,
  LOCATION_ATLAS_PATH,
  LOCATION_FRAMES,
  SPRITE_ATLAS_PATH,
  SPRITE_FRAMES,
  type SpriteName,
} from './assets';
import { stageEvents, type StageCommand } from './events';

const STAGE_W = 640;
const STAGE_H = 380;

export class PracticeScene extends Phaser.Scene {
  private unsubscribe: (() => void) | null = null;
  private isReady = false;
  private pendingCommands: StageCommand[] = [];

  private currentChallengeId = 'P01';
  private currentLocation: LocationKey = 'camp';
  private currentAvatar: HeroAvatar = 'hero-boy';
  private reducedMotion = false;

  // Dynamic objects rebuilt per challenge
  private sceneLayer: Phaser.GameObjects.Container | null = null;
  private heroSprite: Phaser.GameObjects.Image | null = null;
  private propSprite: Phaser.GameObjects.Image | null = null;
  private npcSprite: Phaser.GameObjects.Image | null = null;
  private crystalSprite: Phaser.GameObjects.Image | null = null;
  private gateLeftDoor: Phaser.GameObjects.Rectangle | null = null;
  private gateRightDoor: Phaser.GameObjects.Rectangle | null = null;
  private glowOverlay: Phaser.GameObjects.Arc | null = null;
  private portalGlows: Phaser.GameObjects.Arc[] = [];
  private statusBanner: Phaser.GameObjects.Text | null = null;

  constructor() {
    super({ key: 'PracticeScene' });
  }

  preload() {
    this.load.image('locations_raw', assetUrl(LOCATION_ATLAS_PATH));
    this.load.spritesheet('sprites', assetUrl(SPRITE_ATLAS_PATH), {
      frameWidth: 362,
      frameHeight: 362,
    });
  }

  create() {
    // Register clean 2px-inset frames from locations atlas so grid lines never bleed
    const locTex = this.textures.get('locations_raw');
    if (locTex) {
      const inset = 3;
      (Object.keys(LOCATION_FRAMES) as LocationKey[]).forEach((key) => {
        const f = LOCATION_FRAMES[key];
        if (!locTex.has(key)) {
          locTex.add(key, 0, f.x + inset, f.y + inset, f.width - inset * 2, f.height - inset * 2);
        }
      });
    }

    // Create lightweight procedural sparkle texture for particle bursts
    if (!this.textures.exists('sparkle_dot')) {
      const g = this.add.graphics();
      g.fillStyle(0xfff4b8, 1);
      g.fillCircle(8, 8, 6);
      g.fillStyle(0xfbcb48, 0.7);
      g.fillCircle(8, 8, 8);
      g.generateTexture('sparkle_dot', 16, 16);
      g.destroy();
    }

    this.sceneLayer = this.add.container(0, 0);
    this.isReady = true;

    this.unsubscribe = stageEvents.subscribe((cmd) => {
      if (!this.isReady) {
        this.pendingCommands.push(cmd);
        return;
      }
      this.handleCommand(cmd);
    });

    while (this.pendingCommands.length > 0) {
      const cmd = this.pendingCommands.shift();
      if (cmd) this.handleCommand(cmd);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe?.();
      this.unsubscribe = null;
    });
  }

  private getSpriteFrame(name: SpriteName): number {
    return SPRITE_FRAMES[name].index;
  }

  private handleCommand(cmd: StageCommand) {
    if (cmd.type === 'LOAD_CHALLENGE') {
      this.currentChallengeId = cmd.challengeId;
      this.currentLocation = cmd.location;
      this.currentAvatar = cmd.avatar;
      this.reducedMotion = cmd.reducedMotion;
      this.buildLocationScene(cmd.crystalEarned);
      return;
    }

    if (cmd.challengeId !== this.currentChallengeId) {
      return;
    }

    if (cmd.type === 'RUN_REACTION') {
      this.playRunReaction(cmd.stdout, cmd.status);
      return;
    }

    if (cmd.type === 'CHECK_RESULT') {
      this.playCheckReaction(cmd.allPassed, cmd.passedCount, cmd.totalCount, cmd.astPassed);
    }
  }

  private clearSceneLayer() {
    this.tweens.killAll();
    this.sceneLayer?.removeAll(true);
    this.heroSprite = null;
    this.propSprite = null;
    this.npcSprite = null;
    this.crystalSprite = null;
    this.gateLeftDoor = null;
    this.gateRightDoor = null;
    this.glowOverlay = null;
    this.portalGlows = [];
    this.statusBanner = null;
  }

  private buildLocationScene(crystalEarned: boolean) {
    if (!this.sceneLayer) return;
    this.clearSceneLayer();

    // Backdrop location frame fitted cleanly with atmospheric framing
    const bg = this.add.image(STAGE_W / 2, STAGE_H / 2 - 12, 'locations_raw', this.currentLocation);
    const scaleX = STAGE_W / bg.width;
    const scaleY = STAGE_H / bg.height;
    bg.setScale(Math.max(scaleX, scaleY));
    this.sceneLayer.add(bg);

    // Subtle dark gradient strip along bottom for crisp status contrast
    const bottomShade = this.add.rectangle(STAGE_W / 2, STAGE_H - 22, STAGE_W, 48, 0x0d1526, 0.76);
    this.sceneLayer.add(bottomShade);

    // Hero character on the left/foreground
    const heroX = this.currentLocation === 'portals' ? 115 : 155;
    const heroY = 262;
    this.heroSprite = this.add
      .image(heroX, heroY, 'sprites', this.getSpriteFrame(this.currentAvatar))
      .setScale(0.36);
    this.sceneLayer.add(this.heroSprite);

    if (!this.reducedMotion) {
      this.tweens.add({
        targets: this.heroSprite,
        y: heroY - 5,
        duration: 1450,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Location-specific interactive actors
    if (this.currentLocation === 'camp') {
      this.glowOverlay = this.add.circle(475, 272, 58, 0xfbcb48, crystalEarned ? 0.35 : 0.08);
      this.propSprite = this.add
        .image(475, 278, 'sprites', this.getSpriteFrame('chest'))
        .setScale(0.31);
      this.sceneLayer.add([this.glowOverlay, this.propSprite]);
    } else if (this.currentLocation === 'gate') {
      // Animated twin wooden doors overlay matching central archway
      this.glowOverlay = this.add.circle(STAGE_W / 2, 232, 72, 0xffe07d, crystalEarned ? 0.36 : 0);
      this.gateLeftDoor = this.add.rectangle(
        crystalEarned ? 248 : 292,
        244,
        52,
        102,
        0x5a3b20,
        crystalEarned ? 0.25 : 0.9,
      );
      this.gateLeftDoor.setStrokeStyle(3, 0x2c1a0d);
      this.gateRightDoor = this.add.rectangle(
        crystalEarned ? 392 : 348,
        244,
        52,
        102,
        0x5a3b20,
        crystalEarned ? 0.25 : 0.9,
      );
      this.gateRightDoor.setStrokeStyle(3, 0x2c1a0d);
      this.sceneLayer.add([this.glowOverlay, this.gateLeftDoor, this.gateRightDoor]);
      if (crystalEarned && this.heroSprite) {
        this.heroSprite.setPosition(320, 260);
      }
    } else if (this.currentLocation === 'merchant') {
      this.npcSprite = this.add
        .image(478, 258, 'sprites', this.getSpriteFrame('merchant'))
        .setScale(0.38);
      this.propSprite = this.add
        .image(325, 286, 'sprites', this.getSpriteFrame('coin'))
        .setScale(0.16)
        .setAlpha(crystalEarned ? 0.15 : 0.95);
      this.sceneLayer.add([this.npcSprite, this.propSprite]);
      if (!this.reducedMotion) {
        this.tweens.add({
          targets: this.npcSprite,
          y: 254,
          duration: 1800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    } else if (this.currentLocation === 'portals') {
      // 3 interactive glowing energy halos over left (Forest/green), center (Desert/gold), right (Cave/blue) portals
      const p1 = this.add.circle(135, 245, 50, 0x70d357, crystalEarned ? 0.36 : 0.08);
      const p2 = this.add.circle(325, 240, 52, 0xfbcb48, crystalEarned ? 0.36 : 0.08);
      const p3 = this.add.circle(515, 245, 50, 0x58b8ff, crystalEarned ? 0.36 : 0.08);
      this.portalGlows = [p1, p2, p3];
      this.sceneLayer.add(this.portalGlows);
    } else if (this.currentLocation === 'dragon') {
      const dragonX = crystalEarned ? 485 : 435;
      const dragonY = crystalEarned ? 168 : 254;
      this.npcSprite = this.add
        .image(dragonX, dragonY, 'sprites', this.getSpriteFrame('dragon'))
        .setScale(0.4);
      this.sceneLayer.add(this.npcSprite);
      if (!this.reducedMotion) {
        this.tweens.add({
          targets: this.npcSprite,
          y: dragonY - 7,
          duration: 1700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      if (crystalEarned && this.heroSprite) {
        this.heroSprite.setPosition(315, 260);
      }
    }

    // Crystal reward badge (visible only when earned!)
    this.crystalSprite = this.add
      .image(STAGE_W - 54, 54, 'sprites', this.getSpriteFrame('crystal'))
      .setScale(crystalEarned ? 0.22 : 0.001)
      .setAlpha(crystalEarned ? 1 : 0);
    this.sceneLayer.add(this.crystalSprite);

    if (crystalEarned && !this.reducedMotion) {
      this.tweens.add({
        targets: this.crystalSprite,
        y: 48,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const defaultLabel = crystalEarned
      ? 'Испытание пройдено! Кристалл локации сияет в твоём рюкзаке.'
      : 'Напиши программу на Python, запусти и нажми «Проверить»!';

    this.statusBanner = this.add
      .text(STAGE_W / 2, STAGE_H - 22, defaultLabel, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: crystalEarned ? '#9BF084' : '#F5ECDA',
        align: 'center',
      })
      .setOrigin(0.5);
    this.sceneLayer.add(this.statusBanner);
  }

  private burstSparkles(x: number, y: number, tint = 0xfbcb48, count = 16) {
    if (this.reducedMotion || !this.sceneLayer) return;
    const emitter = this.add.particles(x, y, 'sparkle_dot', {
      speed: { min: 45, max: 140 },
      scale: { start: 0.75, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 650,
      tint,
      emitting: false,
    });
    this.sceneLayer.add(emitter);
    emitter.explode(count);
    this.time.delayedCall(750, () => emitter.destroy());
  }

  private setBanner(text: string, color = '#F5ECDA') {
    if (!this.statusBanner) return;
    this.statusBanner.setText(text);
    this.statusBanner.setColor(color);
  }

  private playRunReaction(
    stdout: string,
    status: 'ok' | 'need-input' | 'error' | 'timeout',
  ) {
    if (status === 'error' || status === 'timeout') {
      this.setBanner('Запуск остановился из-за ошибки — посмотри подсказку в терминале.', '#F4A69E');
      if (this.heroSprite && !this.reducedMotion) {
        this.tweens.add({
          targets: this.heroSprite,
          x: this.heroSprite.x - 6,
          duration: 90,
          yoyo: true,
          repeat: 2,
        });
      }
      return;
    }

    if (status === 'need-input') {
      this.setBanner('Программа ждёт твоего ответа в терминале справа!', '#FFE07D');
      return;
    }

    const out = stdout.trim();
    if (this.currentLocation === 'portals') {
      this.portalGlows.forEach((p) => p.setAlpha(0.08));
      if (out.includes('Лес') && this.portalGlows[0]) {
        this.portalGlows[0].setAlpha(0.52);
        this.burstSparkles(135, 245, 0x70d357, 14);
        this.setBanner('Вспыхнул зелёный портал «Лес»! Нажми «Проверить» для всех тестов.', '#9BF084');
      } else if (out.includes('Пустыня') && this.portalGlows[1]) {
        this.portalGlows[1].setAlpha(0.52);
        this.burstSparkles(325, 240, 0xfbcb48, 14);
        this.setBanner('Вспыхнул золотой портал «Пустыня»! Нажми «Проверить» для всех тестов.', '#FFE07D');
      } else if (out.includes('Пещера') && this.portalGlows[2]) {
        this.portalGlows[2].setAlpha(0.52);
        this.burstSparkles(515, 245, 0x58b8ff, 14);
        this.setBanner('Вспыхнул кристальный портал «Пещера»! Нажми «Проверить»!', '#9AD4FF');
      } else if (out.includes('Нет такого портала')) {
        this.setBanner('Порталы спят: такого номера нет. Проверь решение кнопкой «Проверить»!', '#F5ECDA');
      } else {
        this.setBanner('Код выполнен! Проверь вывод в терминале и нажми «Проверить».', '#F5ECDA');
      }
      return;
    }

    if (this.currentLocation === 'merchant') {
      if (out.includes('Зелье куплено')) {
        this.burstSparkles(478, 250, 0x70d357, 14);
        this.setBanner('Торговец улыбается: зелье готово! Нажми «Проверить» для награды.', '#9BF084');
      } else if (out.includes('Недостаточно монет')) {
        this.setBanner('Монет пока не хватает — торговец ждёт, когда ты проверишь обе ветки!', '#FFE07D');
      } else {
        this.setBanner('Код выполнен! Посмотри вывод в терминале.', '#F5ECDA');
      }
      return;
    }

    if (this.currentLocation === 'dragon') {
      if (out.includes('Проход открыт')) {
        this.burstSparkles(435, 220, 0x70d357, 14);
        this.setBanner('Дракон дружелюбно машет крыльями! Нажми «Проверить»!', '#9BF084');
      } else if (out.includes('Нужен ключ') || out.includes('Нужно восстановить здоровье')) {
        if (this.heroSprite && !this.reducedMotion) {
          this.tweens.add({
            targets: this.heroSprite,
            x: 125,
            duration: 350,
            ease: 'Quad.easeOut',
          });
        }
        this.setBanner('Герой спокойно отступает, чтобы подготовиться лучше.', '#FFE07D');
      } else {
        this.setBanner('Код выполнен! Посмотри результат в терминале.', '#F5ECDA');
      }
      return;
    }

    if (out.length > 0) {
      this.burstSparkles(this.heroSprite?.x ?? 180, 230, 0xfbcb48, 10);
      this.setBanner('Программа отработала! Теперь нажми «Проверить», чтобы пройти тесты.', '#FFE07D');
    } else {
      this.setBanner('Программа завершилась без вывода. Добавь print() и попробуй снова.', '#F5ECDA');
    }
  }

  private playCheckReaction(
    allPassed: boolean,
    passedCount: number,
    totalCount: number,
    astPassed: boolean,
  ) {
    if (!allPassed) {
      if (!astPassed) {
        this.setBanner(
          'Проверь обязательные команды Python (подробности в блоке «Тесты»).',
          '#FFE07D',
        );
      } else if (passedCount > 0) {
        this.setBanner(
          `Частичный успех: пройдено ${passedCount} из ${totalCount} тестов. Почти готово!`,
          '#FFE07D',
        );
      } else {
        this.setBanner('Пока не пройдено — загляни в «Тесты» или «Подсказку» и попробуй снова!', '#F4A69E');
      }
      if (this.crystalSprite) {
        this.crystalSprite.setAlpha(0);
      }
      return;
    }

    // FULL VICTORY EVENT PER LOCATION!
    if (this.currentLocation === 'camp') {
      if (this.glowOverlay) this.glowOverlay.setAlpha(0.45);
      if (this.propSprite && !this.reducedMotion) {
        this.tweens.add({
          targets: this.propSprite,
          scale: 0.36,
          duration: 180,
          yoyo: true,
        });
      }
      // Flying coin arc from chest to hero
      if (!this.reducedMotion && this.sceneLayer) {
        const coin = this.add.image(470, 260, 'sprites', this.getSpriteFrame('coin')).setScale(0.16);
        this.sceneLayer.add(coin);
        this.tweens.add({
          targets: coin,
          x: 175,
          y: 235,
          alpha: 0,
          duration: 620,
          ease: 'Quad.easeOut',
          onComplete: () => coin.destroy(),
        });
      }
      this.burstSparkles(475, 255, 0xfbcb48, 22);
      this.setBanner('Сундук открыт! Герой получил снаряжение и первый кристалл!', '#9BF084');
    } else if (this.currentLocation === 'gate') {
      if (this.glowOverlay) this.glowOverlay.setAlpha(0.42);
      if (this.gateLeftDoor && this.gateRightDoor) {
        if (this.reducedMotion) {
          this.gateLeftDoor.setX(245).setAlpha(0.2);
          this.gateRightDoor.setX(395).setAlpha(0.2);
        } else {
          this.tweens.add({ targets: this.gateLeftDoor, x: 245, alpha: 0.2, duration: 550 });
          this.tweens.add({ targets: this.gateRightDoor, x: 395, alpha: 0.2, duration: 550 });
        }
      }
      if (this.heroSprite) {
        if (this.reducedMotion) {
          this.heroSprite.setX(320);
        } else {
          this.tweens.add({ targets: this.heroSprite, x: 320, duration: 650, ease: 'Sine.easeInOut' });
        }
      }
      this.burstSparkles(320, 235, 0xffe07d, 22);
      this.setBanner('Городские ворота распахнулись! Кристалл твой!', '#9BF084');
    } else if (this.currentLocation === 'merchant') {
      if (this.propSprite) {
        if (this.reducedMotion) {
          this.propSprite.setAlpha(0.15);
        } else {
          this.tweens.add({
            targets: this.propSprite,
            x: 470,
            y: 248,
            alpha: 0,
            duration: 500,
          });
        }
      }
      this.burstSparkles(468, 250, 0x70d357, 22);
      this.setBanner('Торговец передал магическое зелье! Кристалл собран!', '#9BF084');
    } else if (this.currentLocation === 'portals') {
      this.portalGlows.forEach((p, idx) => {
        p.setAlpha(0.45);
        const tints = [0x70d357, 0xfbcb48, 0x58b8ff];
        this.burstSparkles(p.x, p.y, tints[idx] ?? 0xfbcb48, 16);
      });
      this.setBanner('Все три портала настроены идеально! Кристалл активирован!', '#9BF084');
    } else if (this.currentLocation === 'dragon') {
      if (this.npcSprite) {
        if (this.reducedMotion) {
          this.npcSprite.setPosition(490, 168);
        } else {
          this.tweens.add({
            targets: this.npcSprite,
            x: 490,
            y: 168,
            duration: 650,
            ease: 'Sine.easeOut',
          });
        }
      }
      if (this.heroSprite) {
        if (this.reducedMotion) {
          this.heroSprite.setX(315);
        } else {
          this.tweens.add({
            targets: this.heroSprite,
            x: 315,
            duration: 700,
            ease: 'Sine.easeInOut',
          });
        }
      }
      this.burstSparkles(370, 210, 0x70d357, 26);
      this.setBanner('Дружелюбный дракон уступил дорогу! Последний кристалл твой!', '#9BF084');
    }

    // Spawn glowing Emerald Crystal reward
    if (this.crystalSprite) {
      if (this.reducedMotion) {
        this.crystalSprite.setScale(0.22).setAlpha(1);
      } else {
        this.crystalSprite.setScale(0.05).setAlpha(0);
        this.tweens.add({
          targets: this.crystalSprite,
          scale: 0.22,
          alpha: 1,
          duration: 500,
          ease: 'Back.easeOut',
        });
      }
      this.burstSparkles(STAGE_W - 54, 54, 0x70d357, 18);
    }
  }
}
