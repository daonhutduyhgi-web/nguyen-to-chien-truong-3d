import { ElementType, SkillKey } from '../types';
import {
  AudioPriority,
  ElementAudioEngine,
  sharedElementAudio,
} from './ElementAudioEngine';
import { ELEMENT_AUDIO_PROFILES, ImpactKind } from './ElementProfiles';

export type { ImpactKind } from './ElementProfiles';
export { ElementAudioEngine, sharedElementAudio } from './ElementAudioEngine';
export { ELEMENT_AUDIO_PROFILES } from './ElementProfiles';

/**
 * Shared Web Audio API sound interface for all 5 elements (Thủy, Hỏa, Thổ, Lôi, Phong).
 * Backed by the shared ElementAudioEngine with voice-polyphony limits, soft-clipping,
 * brickwall limiting, and per-event cooldown throttling so heavy combat never crackles.
 */
export class SoundFX {
  private readonly engine: ElementAudioEngine;

  constructor(engine: ElementAudioEngine = sharedElementAudio) {
    this.engine = engine;
  }

  public get muted(): boolean {
    return this.engine.muted;
  }

  public set muted(value: boolean) {
    this.engine.muted = value;
  }

  public unlock() {
    this.engine.unlock();
  }

  public stopAll() {
    this.engine.stopAll();
  }

  public getActiveVoiceCount(): number {
    return this.engine.getActiveVoiceCount();
  }

  /**
   * Element-specific spell cast wind-up / pre-cast charge clip.
   */
  public playWindup(element: ElementType, skill: SkillKey, durationSec = 0.3) {
    if (!this.engine.tryAcquireCooldown(`windup:${element}:${skill}`, 60)) return;
    const dur = Math.max(0.12, Math.min(0.8, durationSec));
    ELEMENT_AUDIO_PROFILES[element].playWindup(this.engine, skill, dur);
  }

  /**
   * Element-specific attack / skill activation clip.
   */
  public playAttack(element: ElementType, skill: SkillKey, comboStep = 1) {
    const minCooldown = skill === 'F' ? 75 : skill === 'BASIC' ? 38 : 48;
    if (!this.engine.tryAcquireCooldown(`attack:${element}:${skill}`, minCooldown)) {
      return;
    }
    ELEMENT_AUDIO_PROFILES[element].playAttack(this.engine, skill, comboStep);
  }

  /**
   * Element-specific impact & projectile detonation clips.
   */
  public playImpact(
    element: ElementType,
    heavy = false,
    kind: ImpactKind = 'melee'
  ) {
    const minCooldown = heavy ? 65 : 50;
    if (
      !this.engine.tryAcquireCooldown(
        `impact:${element}:${heavy ? 1 : 0}:${kind}`,
        minCooldown
      )
    ) {
      return;
    }
    ELEMENT_AUDIO_PROFILES[element].playImpact(this.engine, heavy, kind);
  }

  public playJump(element: ElementType, isDoubleJump = false) {
    if (
      !this.engine.tryAcquireCooldown(
        `jump:${element}:${isDoubleJump ? 1 : 0}`,
        55
      )
    ) {
      return;
    }
    ELEMENT_AUDIO_PROFILES[element].playJump(this.engine, isDoubleJump);
  }

  public playShatter() {
    if (!this.engine.tryAcquireCooldown('shatter', 75)) return;
    [1680, 2140, 2650].forEach((freq, idx) => {
      this.engine.playTone({
        f1: freq,
        f2: freq * 0.65,
        duration: 0.16,
        delay: idx * 0.03,
        type: 'triangle',
        volume: 0.1,
        priority: AudioPriority.NORMAL,
      });
    });
    this.engine.playNoise({
      duration: 0.24,
      freq1: 3500,
      freq2: 2000,
      filterType: 'highpass',
      q: 1.4,
      volume: 0.14,
      pink: false,
      priority: AudioPriority.NORMAL,
    });
  }

  public playBurnTick() {
    if (!this.engine.tryAcquireCooldown('burnTick', 160)) return;
    this.engine.playNoise({
      duration: 0.09,
      freq1: 2200,
      freq2: 1400,
      filterType: 'bandpass',
      q: 1.8,
      volume: 0.06,
      pink: true,
      priority: AudioPriority.LOW,
    });
  }

  // Backwards-compatible wrapper
  public playCast(
    element: ElementType,
    tier: 'basic' | 'light' | 'wall' | 'heavy' | 'domain' | 'ult' | 'move'
  ) {
    const keyMap: Record<typeof tier, SkillKey> = {
      basic: 'BASIC',
      light: 'Z',
      wall: 'X',
      heavy: 'C',
      domain: 'V',
      ult: 'B',
      move: 'F',
    };
    this.playAttack(element, keyMap[tier]);
  }

  // Backwards-compatible wrapper
  public playHit(heavy = false, element: ElementType = 'fire') {
    this.playImpact(element, heavy, 'melee');
  }

  public playFreeze() {
    if (!this.engine.tryAcquireCooldown('freeze', 110)) return;
    this.engine.playTone({
      f1: 1400,
      f2: 2600,
      duration: 0.24,
      type: 'sine',
      volume: 0.12,
      priority: AudioPriority.NORMAL,
    });
    this.engine.playTone({
      f1: 1900,
      f2: 3200,
      duration: 0.22,
      delay: 0.08,
      type: 'triangle',
      volume: 0.1,
      priority: AudioPriority.NORMAL,
    });
    this.engine.playNoise({
      duration: 0.24,
      freq1: 4000,
      freq2: 2600,
      filterType: 'highpass',
      q: 1.4,
      volume: 0.09,
      pink: false,
      priority: AudioPriority.NORMAL,
    });
  }

  public playStun() {
    if (!this.engine.tryAcquireCooldown('stun', 110)) return;
    this.engine.playTone({
      f1: 780,
      f2: 1220,
      duration: 0.16,
      type: 'sine',
      volume: 0.11,
      priority: AudioPriority.NORMAL,
    });
    this.engine.playTone({
      f1: 1080,
      f2: 740,
      duration: 0.22,
      delay: 0.07,
      type: 'triangle',
      volume: 0.095,
      priority: AudioPriority.NORMAL,
    });
  }

  public playFloorSlam(heavy = false) {
    if (!this.engine.tryAcquireCooldown(`floorSlam:${heavy ? 1 : 0}`, 80)) return;
    const prio = heavy ? AudioPriority.HIGH : AudioPriority.NORMAL;
    this.engine.playTone({
      f1: heavy ? 135 : 95,
      f2: 36,
      duration: heavy ? 0.3 : 0.18,
      type: 'triangle',
      volume: heavy ? 0.2 : 0.11,
      priority: prio,
    });
    this.engine.playNoise({
      duration: heavy ? 0.26 : 0.14,
      freq1: heavy ? 420 : 280,
      freq2: 160,
      filterType: 'lowpass',
      q: 1.2,
      volume: heavy ? 0.16 : 0.085,
      pink: true,
      priority: prio,
    });
  }

  public playBlock(element?: ElementType) {
    if (!this.engine.tryAcquireCooldown(`block:${element ?? 'default'}`, 70)) {
      return;
    }
    if (element) {
      ELEMENT_AUDIO_PROFILES[element].playBlock(this.engine);
      return;
    }
    this.engine.playTone({
      f1: 620,
      f2: 290,
      duration: 0.18,
      type: 'square',
      filterType: 'lowpass',
      filterFreq: 1400,
      volume: 0.1,
      priority: AudioPriority.NORMAL,
    });
  }

  public playVictory(win: boolean) {
    if (!this.engine.tryAcquireCooldown('victory', 350)) return;
    const notes = win
      ? [392, 493.88, 587.33, 783.99]
      : [330, 293.66, 246.94, 196];
    notes.forEach((f, i) => {
      this.engine.playTone({
        f1: f,
        f2: f * 1.02,
        duration: 0.25,
        delay: i * 0.11,
        type: 'triangle',
        volume: 0.15,
        priority: AudioPriority.HIGH,
      });
    });
  }
}
