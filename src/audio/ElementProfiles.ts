import { ElementType, SkillKey } from '../types';
import { AudioPriority, ElementAudioEngine } from './ElementAudioEngine';

export type ImpactKind =
  | 'melee'
  | 'arrow'
  | 'orb'
  | 'giantOrb'
  | 'dragon'
  | 'tornado'
  | 'wind_blade'
  | 'wind_spear'
  | 'wind_palm_tornado'
  | 'wind_trident'
  | 'wind_beam'
  | 'zone'
  | 'eruption'
  | 'earth_column'
  | 'earth_boulder'
  | 'earth_hand'
  | 'earth_fans'
  | 'earth_dive'
  | 'wood_spear'
  | 'wood_dragon'
  | 'wood_buddha';

export interface ElementAudioProfile {
  playWindup(engine: ElementAudioEngine, skill: SkillKey, dur: number): void;
  playAttack(engine: ElementAudioEngine, skill: SkillKey, step: number): void;
  playImpact(engine: ElementAudioEngine, heavy: boolean, kind: ImpactKind): void;
  playJump(engine: ElementAudioEngine, isDoubleJump: boolean): void;
  playBlock(engine: ElementAudioEngine): void;
}

// ---------------------------------------------------------------------------
// 1. THỦY (WATER / ICE) — Fluid rush, crystalline ice chimes, glacial resonance
// ---------------------------------------------------------------------------
const waterProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const base = skill === 'B' ? 520 : skill === 'C' ? 680 : 880;
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({ f1: base, f2: base * 1.85, duration: dur, type: 'sine', volume: 0.1, priority: prio });
    engine.playTone({
      f1: base * 1.5,
      f2: base * 2.35,
      duration: dur * 0.82,
      delay: dur * 0.16,
      type: 'triangle',
      volume: 0.075,
      priority: prio,
    });
    engine.playNoise({
      duration: dur,
      freq1: 1100,
      freq2: 4200,
      filterType: 'bandpass',
      q: 3.4,
      volume: 0.1,
      pink: true,
      priority: prio,
    });
  },

  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      const pitch = 560 + step * 115;
      engine.playNoise({
        duration: 0.14,
        freq1: 2200,
        freq2: 880,
        filterType: 'bandpass',
        q: 2.2,
        volume: 0.14,
        pink: true,
        priority: AudioPriority.LOW,
      });
      engine.playTone({
        f1: pitch,
        f2: pitch * 1.42,
        duration: 0.13,
        type: 'triangle',
        volume: 0.1,
        priority: AudioPriority.LOW,
      });
      if (step === 4) {
        // Ice trident eruption upward
        engine.playTone({ f1: 210, f2: 68, duration: 0.28, delay: 0.025, type: 'sawtooth', filterType: 'lowpass', filterFreq: 950, volume: 0.14, priority: AudioPriority.NORMAL });
        engine.playTone({ f1: 1180, f2: 2200, duration: 0.24, delay: 0.035, type: 'sine', volume: 0.12, priority: AudioPriority.NORMAL });
      }
      return;
    }

    if (skill === 'Z') {
      // Crisp crystalline ice arrow release
      engine.playTone({ f1: 1150, f2: 640, duration: 0.16, type: 'triangle', volume: 0.13 });
      engine.playNoise({ duration: 0.18, freq1: 3500, freq2: 1400, filterType: 'bandpass', q: 2.8, volume: 0.13, pink: false });
      return;
    }

    if (skill === 'X') {
      // Ice barrier rise + crystalline lock shimmer
      engine.playTone({ f1: 180, f2: 68, duration: 0.34, type: 'triangle', volume: 0.16 });
      engine.playTone({ f1: 980, f2: 1720, duration: 0.28, delay: 0.03, type: 'sine', volume: 0.11 });
      engine.playNoise({ duration: 0.28, freq1: 1900, freq2: 2800, filterType: 'bandpass', q: 2.2, volume: 0.14, pink: true });
      return;
    }

    if (skill === 'C') {
      // Ice fissure crack + rising crystal spike chimes
      engine.playTone({ f1: 145, f2: 44, duration: 0.4, type: 'sawtooth', filterType: 'lowpass', filterFreq: 750, volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.34, freq1: 950, freq2: 380, filterType: 'lowpass', q: 1.4, volume: 0.18, pink: true, priority: AudioPriority.HIGH });
      [0.05, 0.13, 0.21].forEach((off, idx) => {
        const f = 1040 + idx * 310;
        engine.playTone({ f1: f, f2: f * 1.32, duration: 0.2, delay: off, type: 'sine', volume: 0.09, priority: AudioPriority.NORMAL });
      });
      return;
    }

    if (skill === 'V') {
      // Ice Castle / Glacial Domain + crystalline chord
      engine.playTone({ f1: 210, f2: 88, duration: 0.55, type: 'triangle', volume: 0.17, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.7, freq1: 1000, freq2: 3600, filterType: 'bandpass', q: 2.2, volume: 0.15, pink: true, priority: AudioPriority.HIGH });
      [523.25, 659.25, 783.99, 1046.5].forEach((note, idx) => {
        engine.playTone({ f1: note, f2: note * 1.01, duration: 0.42, delay: idx * 0.055, type: 'sine', volume: 0.08, priority: AudioPriority.NORMAL });
      });
      return;
    }

    if (skill === 'B') {
      // Colossal Ice Orb launch
      engine.playTone({ f1: 320, f2: 820, duration: 0.36, type: 'sine', volume: 0.15, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 640, f2: 140, duration: 0.42, delay: 0.3, type: 'triangle', volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.44, delay: 0.28, freq1: 1700, freq2: 2600, filterType: 'bandpass', q: 1.8, volume: 0.16, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    // F: Ice skate glide
    engine.playNoise({ duration: 0.14, freq1: 2800, freq2: 4600, filterType: 'highpass', q: 1.4, volume: 0.075, pink: false, priority: AudioPriority.LOW });
    engine.playTone({ f1: 1400, f2: 1850, duration: 0.1, type: 'sine', volume: 0.04, priority: AudioPriority.LOW });
  },

  playImpact(engine, heavy, kind) {
    if (kind === 'giantOrb') {
      engine.playTone({ f1: 180, f2: 38, duration: 0.5, type: 'triangle', volume: 0.24, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 1520, f2: 2850, duration: 0.28, type: 'sine', volume: 0.13, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.42, freq1: 2800, freq2: 1200, filterType: 'highpass', q: 1.4, volume: 0.19, pink: false, priority: AudioPriority.HIGH });
      return;
    }
    engine.playTone({
      f1: heavy ? 680 : 880,
      f2: heavy ? 140 : 260,
      duration: heavy ? 0.26 : 0.14,
      type: 'triangle',
      volume: heavy ? 0.18 : 0.13,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.22 : 0.11,
      freq1: 2800,
      freq2: 1400,
      filterType: 'bandpass',
      q: 2.0,
      volume: heavy ? 0.17 : 0.12,
      pink: false,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
  },

  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 180, f2: 340, duration: 0.11, type: 'sine', volume: 0.085, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.08, freq1: 1200, freq2: 2200, filterType: 'bandpass', q: 1.8, volume: 0.055, pink: true, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({ f1: 420, f2: 880, duration: 0.16, type: 'sine', volume: 0.1, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.14, freq1: 2200, freq2: 3800, filterType: 'bandpass', q: 2.4, volume: 0.08, pink: true, priority: AudioPriority.LOW });
  },

  playBlock(engine) {
    engine.playTone({ f1: 920, f2: 460, duration: 0.16, type: 'triangle', volume: 0.12 });
    engine.playNoise({ duration: 0.14, freq1: 3200, freq2: 1800, filterType: 'highpass', q: 1.6, volume: 0.1, pink: false });
  },
};

// ---------------------------------------------------------------------------
// 2. HỎA (FIRE) — Warm combustion roar, surging flames, dragon growl, solar blast
// ---------------------------------------------------------------------------
const fireProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const lowStart = skill === 'B' ? 75 : 110;
    const lowEnd = skill === 'B' ? 280 : 390;
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({
      f1: lowStart,
      f2: lowEnd,
      duration: dur,
      type: 'sawtooth',
      filterType: 'lowpass',
      filterFreq: 1100,
      volume: 0.11,
      priority: prio,
    });
    engine.playNoise({
      duration: dur,
      freq1: 240,
      freq2: 1750,
      filterType: 'lowpass',
      q: 1.4,
      volume: 0.15,
      pink: true,
      priority: prio,
    });
    engine.playTone({
      f1: 320,
      f2: 620,
      duration: dur * 0.65,
      delay: dur * 0.32,
      type: 'triangle',
      volume: 0.08,
      priority: prio,
    });
  },

  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      const pitch = step === 4 ? 190 : 250 + step * 25;
      engine.playTone({
        f1: pitch,
        f2: 65,
        duration: step === 4 ? 0.24 : 0.15,
        type: 'sawtooth',
        filterType: 'lowpass',
        filterFreq: 950,
        volume: step === 4 ? 0.18 : 0.13,
        priority: step === 4 ? AudioPriority.NORMAL : AudioPriority.LOW,
      });
      engine.playNoise({
        duration: step === 4 ? 0.24 : 0.16,
        freq1: 1450,
        freq2: 360,
        filterType: 'lowpass',
        q: 1.5,
        volume: 0.16,
        pink: true,
        priority: step === 4 ? AudioPriority.NORMAL : AudioPriority.LOW,
      });
      return;
    }

    if (skill === 'Z') {
      engine.playTone({ f1: 340, f2: 95, duration: 0.22, type: 'sawtooth', filterType: 'lowpass', filterFreq: 1150, volume: 0.15 });
      engine.playNoise({ duration: 0.24, freq1: 1750, freq2: 400, filterType: 'bandpass', q: 1.4, volume: 0.17, pink: true });
      return;
    }

    if (skill === 'X') {
      // Swirling fire pillars vortex
      engine.playTone({ f1: 120, f2: 210, duration: 0.42, type: 'sawtooth', filterType: 'lowpass', filterFreq: 860, volume: 0.16 });
      engine.playNoise({ duration: 0.48, freq1: 420, freq2: 1450, filterType: 'lowpass', q: 1.7, volume: 0.2, pink: true });
      return;
    }

    if (skill === 'C') {
      engine.playTone({ f1: 240, f2: 58, duration: 0.44, type: 'sawtooth', filterType: 'lowpass', filterFreq: 900, volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.45, freq1: 950, freq2: 280, filterType: 'lowpass', q: 1.3, volume: 0.21, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'V') {
      // Fire Dragon roar + jet combustion
      engine.playTone({ f1: 265, f2: 78, duration: 0.52, type: 'sawtooth', filterType: 'lowpass', filterFreq: 1050, volume: 0.2, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 185, f2: 60, duration: 0.55, delay: 0.035, type: 'square', filterType: 'lowpass', filterFreq: 640, volume: 0.09, priority: AudioPriority.NORMAL });
      engine.playNoise({ duration: 0.56, freq1: 1550, freq2: 320, filterType: 'bandpass', q: 1.5, volume: 0.21, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'B') {
      // Colossal Sun Fireball ignition + launch
      engine.playTone({ f1: 155, f2: 360, duration: 0.18, type: 'sawtooth', filterType: 'lowpass', filterFreq: 950, volume: 0.16, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 280, f2: 52, duration: 0.56, delay: 0.13, type: 'sawtooth', filterType: 'lowpass', filterFreq: 820, volume: 0.22, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.58, delay: 0.11, freq1: 820, freq2: 220, filterType: 'lowpass', q: 1.2, volume: 0.22, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    // F: Flame jet flight thrust
    engine.playNoise({ duration: 0.22, freq1: 950, freq2: 320, filterType: 'lowpass', q: 1.2, volume: 0.13, pink: true, priority: AudioPriority.LOW });
    engine.playTone({ f1: 145, f2: 72, duration: 0.18, type: 'triangle', volume: 0.11, priority: AudioPriority.LOW });
  },

  playImpact(engine, heavy, kind) {
    if (kind === 'giantOrb') {
      engine.playTone({ f1: 155, f2: 30, duration: 0.68, type: 'sawtooth', filterType: 'lowpass', filterFreq: 720, volume: 0.24, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 95, f2: 34, duration: 0.62, type: 'sine', volume: 0.24, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.72, freq1: 1700, freq2: 210, filterType: 'lowpass', q: 1.2, volume: 0.24, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    engine.playTone({
      f1: heavy ? 210 : 280,
      f2: heavy ? 42 : 75,
      duration: heavy ? 0.35 : 0.18,
      type: 'sawtooth',
      filterType: 'lowpass',
      filterFreq: 880,
      volume: heavy ? 0.21 : 0.14,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.34 : 0.16,
      freq1: 1450,
      freq2: 360,
      filterType: 'lowpass',
      q: 1.3,
      volume: heavy ? 0.21 : 0.14,
      pink: true,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
  },

  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 155, f2: 300, duration: 0.11, type: 'sine', volume: 0.085, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.09, freq1: 750, freq2: 400, filterType: 'lowpass', q: 1.2, volume: 0.06, pink: true, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({ f1: 210, f2: 460, duration: 0.18, type: 'sawtooth', filterType: 'lowpass', filterFreq: 950, volume: 0.11, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.22, freq1: 1180, freq2: 400, filterType: 'lowpass', q: 1.4, volume: 0.13, pink: true, priority: AudioPriority.LOW });
  },

  playBlock(engine) {
    engine.playTone({ f1: 240, f2: 95, duration: 0.2, type: 'sawtooth', filterType: 'lowpass', filterFreq: 820, volume: 0.13 });
    engine.playNoise({ duration: 0.18, freq1: 1200, freq2: 450, filterType: 'bandpass', q: 1.6, volume: 0.12, pink: true });
  },
};

// ---------------------------------------------------------------------------
// 3. THỔ (EARTH) — Deep tectonic rumble, heavy stone crunch, seismic slam
// ---------------------------------------------------------------------------
const earthProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({
      f1: 54,
      f2: 118,
      duration: dur,
      type: 'sawtooth',
      filterType: 'lowpass',
      filterFreq: 420,
      volume: 0.15,
      priority: prio,
    });
    engine.playTone({
      f1: 92,
      f2: 168,
      duration: dur * 0.85,
      delay: dur * 0.14,
      type: 'triangle',
      volume: 0.11,
      priority: prio,
    });
    engine.playNoise({
      duration: dur,
      freq1: 140,
      freq2: 600,
      filterType: 'lowpass',
      q: 1.5,
      volume: 0.15,
      pink: true,
      priority: prio,
    });
  },

  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      const pitch = step === 4 ? 110 : 155 + step * 18;
      engine.playTone({
        f1: pitch,
        f2: step === 4 ? 34 : 48,
        duration: step === 4 ? 0.34 : 0.16,
        type: 'triangle',
        volume: step === 4 ? 0.22 : 0.17,
        priority: step === 4 ? AudioPriority.NORMAL : AudioPriority.LOW,
      });
      engine.playNoise({
        duration: step === 4 ? 0.32 : 0.15,
        freq1: step === 4 ? 420 : 540,
        freq2: 180,
        filterType: 'lowpass',
        q: 1.3,
        volume: step === 4 ? 0.22 : 0.15,
        pink: true,
        priority: step === 4 ? AudioPriority.NORMAL : AudioPriority.LOW,
      });
      if (step === 4) {
        engine.playTone({
          f1: 82,
          f2: 30,
          duration: 0.36,
          delay: 0.02,
          type: 'sawtooth',
          filterType: 'lowpass',
          filterFreq: 320,
          volume: 0.14,
          priority: AudioPriority.NORMAL,
        });
      }
      return;
    }

    if (skill === 'Z') {
      // Twin rushing stone columns
      engine.playTone({ f1: 155, f2: 52, duration: 0.28, type: 'sawtooth', filterType: 'lowpass', filterFreq: 520, volume: 0.16 });
      engine.playTone({ f1: 175, f2: 58, duration: 0.26, delay: 0.05, type: 'triangle', volume: 0.15 });
      engine.playNoise({ duration: 0.28, freq1: 680, freq2: 240, filterType: 'lowpass', q: 1.3, volume: 0.18, pink: true });
      return;
    }

    if (skill === 'X') {
      // Massive bedrock wall slab rising
      engine.playTone({ f1: 118, f2: 36, duration: 0.44, type: 'sawtooth', filterType: 'lowpass', filterFreq: 480, volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.42, freq1: 520, freq2: 180, filterType: 'lowpass', q: 1.4, volume: 0.2, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'C') {
      // Heavy stomp crack + boulder rise & kick launch
      engine.playTone({ f1: 130, f2: 42, duration: 0.24, type: 'triangle', volume: 0.2, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 185, f2: 55, duration: 0.32, delay: 0.14, type: 'sawtooth', filterType: 'lowpass', filterFreq: 620, volume: 0.18, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.42, freq1: 580, freq2: 200, filterType: 'lowpass', q: 1.3, volume: 0.2, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'V') {
      // Colossal underground stone hand surge + fist clamp
      engine.playTone({ f1: 95, f2: 34, duration: 0.55, type: 'sawtooth', filterType: 'lowpass', filterFreq: 450, volume: 0.22, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 145, f2: 48, duration: 0.45, delay: 0.12, type: 'triangle', volume: 0.18, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.52, freq1: 460, freq2: 160, filterType: 'lowpass', q: 1.4, volume: 0.22, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'B') {
      // Twin giant semicircular stone fans rising & clamping
      engine.playTone({ f1: 115, f2: 32, duration: 0.62, type: 'sawtooth', filterType: 'lowpass', filterFreq: 480, volume: 0.22, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 86, f2: 30, duration: 0.65, delay: 0.08, type: 'triangle', volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.66, freq1: 520, freq2: 170, filterType: 'lowpass', q: 1.4, volume: 0.22, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    // F: Stone pillar boost or dive slam
    engine.playTone({ f1: 135, f2: 340, duration: 0.24, type: 'triangle', volume: 0.16, priority: AudioPriority.NORMAL });
    engine.playNoise({ duration: 0.24, freq1: 620, freq2: 240, filterType: 'lowpass', q: 1.3, volume: 0.16, pink: true, priority: AudioPriority.NORMAL });
  },

  playImpact(engine, heavy, kind) {
    if (kind === 'earth_fans' || kind === 'earth_hand' || kind === 'earth_dive') {
      engine.playTone({ f1: 115, f2: 30, duration: 0.6, type: 'sawtooth', filterType: 'lowpass', filterFreq: 460, volume: 0.24, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 78, f2: 28, duration: 0.64, type: 'sine', volume: 0.24, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.64, freq1: 1150, freq2: 185, filterType: 'lowpass', q: 1.3, volume: 0.24, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    if (kind === 'earth_boulder') {
      engine.playTone({ f1: 160, f2: 34, duration: 0.42, type: 'sawtooth', filterType: 'lowpass', filterFreq: 560, volume: 0.21, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.42, freq1: 1200, freq2: 250, filterType: 'lowpass', q: 1.2, volume: 0.22, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    engine.playTone({
      f1: heavy ? 135 : 175,
      f2: 34,
      duration: heavy ? 0.36 : 0.18,
      type: 'triangle',
      volume: heavy ? 0.22 : 0.16,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.34 : 0.15,
      freq1: 580,
      freq2: 200,
      filterType: 'lowpass',
      q: 1.3,
      volume: heavy ? 0.22 : 0.15,
      pink: true,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
  },

  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 120, f2: 220, duration: 0.12, type: 'triangle', volume: 0.1, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.09, freq1: 420, freq2: 200, filterType: 'lowpass', q: 1.2, volume: 0.07, pink: true, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({ f1: 160, f2: 380, duration: 0.18, type: 'triangle', volume: 0.13, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.15, freq1: 680, freq2: 280, filterType: 'lowpass', q: 1.3, volume: 0.1, pink: true, priority: AudioPriority.LOW });
  },

  playBlock(engine) {
    engine.playTone({ f1: 140, f2: 46, duration: 0.22, type: 'triangle', volume: 0.17 });
    engine.playNoise({ duration: 0.18, freq1: 620, freq2: 220, filterType: 'lowpass', q: 1.4, volume: 0.15, pink: true });
  },
};

// ---------------------------------------------------------------------------
// 4. LÔI (LIGHTNING) — Crisp Tesla crackle, razor electric slash, thunderclap
// ---------------------------------------------------------------------------
const lightningProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({
      f1: 340,
      f2: 1280,
      duration: dur,
      type: 'sawtooth',
      filterType: 'bandpass',
      filterFreq: 1800,
      filterQ: 1.4,
      volume: 0.095,
      priority: prio,
    });
    engine.playTone({
      f1: 680,
      f2: 2050,
      duration: Math.max(0.08, dur - 0.04),
      delay: 0.04,
      type: 'square',
      filterType: 'bandpass',
      filterFreq: 2400,
      filterQ: 1.8,
      volume: 0.055,
      priority: prio,
    });
    engine.playNoise({
      duration: dur,
      freq1: 1600,
      freq2: 5000,
      filterType: 'bandpass',
      q: 2.8,
      volume: 0.085,
      pink: false,
      priority: prio,
    });
  },

  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      if (step === 4) {
        // 4th hit: Sky-splitting lightning strike + rolling thunderclap
        engine.playTone({ f1: 1950, f2: 260, duration: 0.22, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1800, volume: 0.15, priority: AudioPriority.NORMAL });
        engine.playTone({ f1: 135, f2: 38, duration: 0.36, delay: 0.02, type: 'triangle', volume: 0.19, priority: AudioPriority.NORMAL });
        engine.playNoise({ duration: 0.2, freq1: 4200, freq2: 1100, filterType: 'bandpass', q: 2.2, volume: 0.16, pink: false, priority: AudioPriority.NORMAL });
        return;
      }
      const pitch = 780 + step * 110;
      engine.playTone({
        f1: pitch,
        f2: 240,
        duration: 0.13,
        type: 'sawtooth',
        filterType: 'bandpass',
        filterFreq: 1600,
        volume: 0.11,
        priority: AudioPriority.LOW,
      });
      engine.playNoise({
        duration: 0.09,
        freq1: 3200,
        freq2: 1800,
        filterType: 'bandpass',
        q: 2.4,
        volume: 0.12,
        pink: false,
        priority: AudioPriority.LOW,
      });
      return;
    }

    if (skill === 'Z') {
      // Razor-sharp horizontal electric slash sweep
      engine.playTone({ f1: 1720, f2: 320, duration: 0.19, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1900, volume: 0.15 });
      engine.playNoise({ duration: 0.2, freq1: 4200, freq2: 1200, filterType: 'bandpass', q: 2.8, volume: 0.16, pink: false });
      return;
    }

    if (skill === 'X') {
      // Surging golden electric body cloak activation
      engine.playTone({ f1: 360, f2: 1420, duration: 0.28, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1600, volume: 0.13 });
      engine.playTone({ f1: 720, f2: 1180, duration: 0.24, delay: 0.04, type: 'triangle', volume: 0.11 });
      engine.playNoise({ duration: 0.28, freq1: 1800, freq2: 4400, filterType: 'bandpass', q: 2.4, volume: 0.14, pink: false });
      return;
    }

    if (skill === 'C') {
      // Palm cone lightning barrage
      engine.playTone({ f1: 620, f2: 1380, duration: 0.2, type: 'triangle', volume: 0.12, priority: AudioPriority.NORMAL });
      engine.playTone({ f1: 1280, f2: 320, duration: 0.26, delay: 0.06, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1700, volume: 0.13, priority: AudioPriority.NORMAL });
      engine.playNoise({ duration: 0.2, delay: 0.05, freq1: 3400, freq2: 1600, filterType: 'bandpass', q: 2.6, volume: 0.14, pink: false, priority: AudioPriority.NORMAL });
      return;
    }

    if (skill === 'V') {
      // Sustained golden portal + roaring lightning beam
      engine.playTone({ f1: 980, f2: 150, duration: 0.44, type: 'sawtooth', filterType: 'lowpass', filterFreq: 2400, volume: 0.17, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 220, f2: 72, duration: 0.48, delay: 0.02, type: 'triangle', volume: 0.18, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.46, freq1: 3400, freq2: 950, filterType: 'bandpass', q: 2.2, volume: 0.18, pink: false, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'B') {
      // Golden Thunder Dragon dive + giant thunderclap
      engine.playTone({ f1: 1320, f2: 95, duration: 0.44, type: 'sawtooth', filterType: 'lowpass', filterFreq: 2600, volume: 0.18, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 180, f2: 44, duration: 0.54, delay: 0.04, type: 'triangle', volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.4, freq1: 2400, freq2: 900, filterType: 'bandpass', q: 2.0, volume: 0.19, pink: false, priority: AudioPriority.HIGH });
      return;
    }

    // F: Ultra-fast thunder flash dash snap
    engine.playTone({ f1: 1750, f2: 420, duration: 0.13, type: 'sawtooth', filterType: 'bandpass', filterFreq: 2100, volume: 0.12, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.12, freq1: 4600, freq2: 1800, filterType: 'highpass', q: 1.6, volume: 0.11, pink: false, priority: AudioPriority.LOW });
  },

  playImpact(engine, heavy) {
    engine.playTone({
      f1: heavy ? 980 : 1240,
      f2: 120,
      duration: heavy ? 0.24 : 0.14,
      type: 'sawtooth',
      filterType: 'bandpass',
      filterFreq: 1800,
      volume: heavy ? 0.18 : 0.14,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.28 : 0.12,
      freq1: 2800,
      freq2: 1200,
      filterType: 'bandpass',
      q: 2.2,
      volume: heavy ? 0.19 : 0.13,
      pink: false,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    if (heavy) {
      engine.playTone({ f1: 160, f2: 42, duration: 0.4, delay: 0.02, type: 'triangle', volume: 0.2, priority: AudioPriority.HIGH });
    }
  },

  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 210, f2: 420, duration: 0.1, type: 'sine', volume: 0.085, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.07, freq1: 2400, freq2: 3400, filterType: 'bandpass', q: 2.5, volume: 0.055, pink: false, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({ f1: 460, f2: 1120, duration: 0.14, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1800, volume: 0.1, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.12, freq1: 3200, freq2: 4800, filterType: 'bandpass', q: 2.4, volume: 0.08, pink: false, priority: AudioPriority.LOW });
  },

  playBlock(engine) {
    engine.playTone({ f1: 880, f2: 360, duration: 0.15, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1600, volume: 0.12 });
    engine.playNoise({ duration: 0.12, freq1: 3400, freq2: 2000, filterType: 'bandpass', q: 2.4, volume: 0.1, pink: false });
  },
};

// ---------------------------------------------------------------------------
// 5. PHONG (WIND) — Resonant whistling gusts, bow twangs, blade slices, cyclone
// ---------------------------------------------------------------------------
const windProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    if (skill === 'BASIC') {
      engine.playNoise({ duration: dur, freq1: 700, freq2: 2600, filterType: 'bandpass', q: 4.4, volume: 0.11, pink: true, priority: AudioPriority.LOW });
      engine.playTone({ f1: 340, f2: 560, duration: dur, type: 'sine', volume: 0.06, priority: AudioPriority.LOW });
      return;
    }
    if (skill === 'B' || skill === 'V') {
      engine.playNoise({ duration: dur, freq1: 480, freq2: 2900, filterType: 'bandpass', q: 4.8, volume: 0.15, pink: true, priority: prio });
      engine.playTone({ f1: 380, f2: 920, duration: dur, type: 'sine', volume: 0.1, priority: prio });
      engine.playTone({ f1: 570, f2: 1240, duration: dur * 0.8, delay: dur * 0.2, type: 'triangle', volume: 0.065, priority: prio });
      return;
    }
    engine.playNoise({ duration: dur, freq1: 800, freq2: 3200, filterType: 'bandpass', q: 4.0, volume: 0.12, pink: true, priority: prio });
    engine.playTone({ f1: 480, f2: 1080, duration: dur, type: 'sine', volume: 0.085, priority: prio });
  },

  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      if (step <= 3) {
        // Bowstring twang + whistling arrow flight
        engine.playTone({ f1: 290 + step * 35, f2: 110, duration: 0.12, type: 'triangle', volume: 0.13, priority: AudioPriority.LOW });
        engine.playNoise({ duration: 0.18, freq1: 2200, freq2: 950, filterType: 'bandpass', q: 3.8, volume: 0.13, pink: true, priority: AudioPriority.LOW });
        engine.playTone({ f1: 1280 + step * 110, f2: 840, duration: 0.14, delay: 0.02, type: 'sine', volume: 0.065, priority: AudioPriority.LOW });
      } else {
        // Hit 4: Wind Trident throw
        engine.playNoise({ duration: 0.28, freq1: 900, freq2: 2800, filterType: 'bandpass', q: 2.8, volume: 0.18, priority: AudioPriority.NORMAL, pink: true });
        engine.playTone({ f1: 520, f2: 175, duration: 0.26, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1100, volume: 0.13, priority: AudioPriority.NORMAL });
        engine.playTone({ f1: 880, f2: 1340, duration: 0.18, delay: 0.02, type: 'sine', volume: 0.095, priority: AudioPriority.NORMAL });
      }
      return;
    }

    if (skill === 'Z') {
      // 3 slicing Wind Blades (triple staggered air-slice)
      [0, 0.045, 0.09].forEach((offset, idx) => {
        const f = 920 + idx * 180;
        engine.playTone({ f1: f, f2: f * 0.48, duration: 0.13, delay: offset, type: 'triangle', volume: 0.11, priority: AudioPriority.NORMAL });
        engine.playNoise({ duration: 0.14, delay: offset, freq1: 2800, freq2: 1100, filterType: 'bandpass', q: 4.0, volume: 0.12, pink: true, priority: AudioPriority.NORMAL });
      });
      return;
    }

    if (skill === 'X') {
      // Orbital white wind shield vortex
      engine.playNoise({ duration: 0.45, freq1: 620, freq2: 2400, filterType: 'bandpass', q: 4.4, volume: 0.17, pink: true });
      engine.playTone({ f1: 420, f2: 860, duration: 0.34, type: 'sine', volume: 0.1 });
      return;
    }

    if (skill === 'C') {
      // Piercing Wind Spear throw + dome
      engine.playTone({ f1: 780, f2: 210, duration: 0.34, type: 'sawtooth', filterType: 'bandpass', filterFreq: 1300, volume: 0.13, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.38, freq1: 2600, freq2: 750, filterType: 'bandpass', q: 3.4, volume: 0.2, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    if (skill === 'V') {
      // Cylindrical white wind beam blast
      engine.playTone({ f1: 340, f2: 115, duration: 0.48, type: 'triangle', volume: 0.16, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.64, freq1: 1900, freq2: 620, filterType: 'bandpass', q: 2.6, volume: 0.21, pink: true, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.54, delay: 0.08, freq1: 1200, freq2: 2600, filterType: 'highpass', q: 1.8, volume: 0.1, pink: true, priority: AudioPriority.NORMAL });
      return;
    }

    if (skill === 'B') {
      // Giant Tornado eruption
      engine.playTone({ f1: 460, f2: 140, duration: 0.45, type: 'sine', volume: 0.15, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.62, freq1: 520, freq2: 2100, filterType: 'bandpass', q: 3.2, volume: 0.21, pink: true, priority: AudioPriority.HIGH });
      return;
    }

    // F: Wind flight lift-off gust
    engine.playNoise({ duration: 0.28, freq1: 750, freq2: 2600, filterType: 'bandpass', q: 3.6, volume: 0.14, pink: true, priority: AudioPriority.LOW });
    engine.playTone({ f1: 360, f2: 720, duration: 0.22, type: 'sine', volume: 0.09, priority: AudioPriority.LOW });
  },

  playImpact(engine, heavy, kind) {
    if (kind === 'wind_beam' || kind === 'tornado') {
      engine.playTone({ f1: 380, f2: 120, duration: 0.2, type: 'sine', volume: 0.13 });
      engine.playNoise({ duration: 0.22, freq1: 2200, freq2: 750, filterType: 'bandpass', q: 3.0, volume: 0.15, pink: true });
      return;
    }
    if (kind === 'arrow') {
      engine.playTone({ f1: 620, f2: 220, duration: 0.1, type: 'triangle', volume: 0.13, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.08, freq1: 2400, freq2: 1400, filterType: 'bandpass', q: 2.8, volume: 0.11, pink: true, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({
      f1: heavy ? 480 : 720,
      f2: heavy ? 95 : 190,
      duration: heavy ? 0.26 : 0.14,
      type: 'triangle',
      volume: heavy ? 0.18 : 0.14,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.28 : 0.14,
      freq1: 2800,
      freq2: 900,
      filterType: 'bandpass',
      q: 3.4,
      volume: heavy ? 0.2 : 0.14,
      pink: true,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
  },

  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 180, f2: 340, duration: 0.11, type: 'sine', volume: 0.08, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.09, freq1: 1000, freq2: 2400, filterType: 'bandpass', q: 3.2, volume: 0.06, pink: true, priority: AudioPriority.LOW });
      return;
    }
    engine.playNoise({ duration: 0.2, freq1: 900, freq2: 2800, filterType: 'bandpass', q: 3.6, volume: 0.12, pink: true, priority: AudioPriority.LOW });
    engine.playTone({ f1: 360, f2: 740, duration: 0.16, type: 'sine', volume: 0.085, priority: AudioPriority.LOW });
  },

  playBlock(engine) {
    engine.playNoise({ duration: 0.18, freq1: 1200, freq2: 3000, filterType: 'bandpass', q: 4.0, volume: 0.14, pink: true });
    engine.playTone({ f1: 680, f2: 960, duration: 0.14, type: 'sine', volume: 0.095 });
  },
};

const woodProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const base = skill === 'B' ? 140 : skill === 'V' ? 180 : 240;
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({ f1: base, f2: base * 1.4, duration: dur, type: 'triangle', volume: 0.12, priority: prio });
    engine.playNoise({ duration: dur, freq1: 400, freq2: 1200, filterType: 'bandpass', q: 2.8, volume: 0.1, pink: true, priority: prio });
  },
  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      const f = 160 + step * 40;
      engine.playTone({ f1: f, f2: f * 0.7, duration: 0.12, type: 'triangle', volume: 0.11, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.09, freq1: 600, freq2: 1800, filterType: 'bandpass', q: 3.0, volume: 0.08, pink: true, priority: AudioPriority.LOW });
      return;
    }
    if (skill === 'Z') {
      engine.playTone({ f1: 220, f2: 440, duration: 0.18, type: 'triangle', volume: 0.14, priority: AudioPriority.NORMAL });
      engine.playNoise({ duration: 0.16, freq1: 800, freq2: 2200, filterType: 'bandpass', q: 3.2, volume: 0.12, pink: true, priority: AudioPriority.NORMAL });
      return;
    }
    if (skill === 'C' || skill === 'X') {
      engine.playTone({ f1: 130, f2: 260, duration: 0.28, type: 'sine', volume: 0.16, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.25, freq1: 300, freq2: 1500, filterType: 'bandpass', q: 2.6, volume: 0.15, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    if (skill === 'V') {
      engine.playTone({ f1: 110, f2: 320, duration: 0.35, type: 'triangle', volume: 0.18, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.32, freq1: 250, freq2: 1800, filterType: 'bandpass', q: 3.0, volume: 0.18, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    if (skill === 'B') {
      engine.playTone({ f1: 80, f2: 280, duration: 0.5, type: 'triangle', volume: 0.22, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.45, freq1: 200, freq2: 2400, filterType: 'bandpass', q: 3.5, volume: 0.22, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    engine.playTone({ f1: 200, f2: 380, duration: 0.2, type: 'sine', volume: 0.12, priority: AudioPriority.LOW });
    engine.playNoise({ duration: 0.18, freq1: 500, freq2: 2000, filterType: 'bandpass', q: 3.0, volume: 0.1, pink: true, priority: AudioPriority.LOW });
  },
  playImpact(engine, heavy, kind) {
    if (kind === 'wood_spear' || kind === 'wood_dragon' || kind === 'wood_buddha') {
      engine.playTone({ f1: heavy ? 90 : 180, f2: heavy ? 220 : 360, duration: heavy ? 0.3 : 0.16, type: 'triangle', volume: heavy ? 0.22 : 0.15 });
      engine.playNoise({ duration: heavy ? 0.32 : 0.16, freq1: 350, freq2: 2000, filterType: 'bandpass', q: 3.2, volume: heavy ? 0.24 : 0.16, pink: true });
      return;
    }
    engine.playTone({ f1: heavy ? 120 : 200, f2: heavy ? 60 : 120, duration: heavy ? 0.25 : 0.14, type: 'triangle', volume: heavy ? 0.18 : 0.13 });
    engine.playNoise({ duration: heavy ? 0.26 : 0.14, freq1: 400, freq2: 1600, filterType: 'bandpass', q: 3.0, volume: heavy ? 0.18 : 0.13, pink: true });
  },
  playJump(engine, isDoubleJump) {
    if (!isDoubleJump) {
      engine.playTone({ f1: 190, f2: 320, duration: 0.1, type: 'triangle', volume: 0.08, priority: AudioPriority.LOW });
      return;
    }
    engine.playTone({ f1: 280, f2: 520, duration: 0.15, type: 'triangle', volume: 0.1, priority: AudioPriority.LOW });
  },
  playBlock(engine) {
    engine.playNoise({ duration: 0.16, freq1: 800, freq2: 2400, filterType: 'bandpass', q: 3.8, volume: 0.13 });
    engine.playTone({ f1: 320, f2: 580, duration: 0.12, type: 'triangle', volume: 0.09 });
  },
};

const voidProfile: ElementAudioProfile = {
  playWindup(engine, skill, dur) {
    const base = skill === 'B' ? 190 : 320;
    const prio = skill === 'B' || skill === 'V' ? AudioPriority.HIGH : AudioPriority.NORMAL;
    engine.playTone({ f1: base, f2: base * 1.9, duration: dur, type: 'sine', volume: 0.11, priority: prio });
    engine.playNoise({
      duration: dur,
      freq1: 900,
      freq2: 2600,
      filterType: 'bandpass',
      q: 3.4,
      volume: 0.09,
      pink: true,
      priority: prio,
    });
  },
  playAttack(engine, skill, step) {
    if (skill === 'BASIC') {
      const f = 195 + step * 55;
      engine.playTone({ f1: f, f2: f * 0.52, duration: 0.11, type: 'triangle', volume: 0.14, priority: AudioPriority.LOW });
      engine.playNoise({ duration: 0.08, freq1: 1400, freq2: 520, filterType: 'bandpass', q: 2.0, volume: 0.11, pink: true, priority: AudioPriority.LOW });
      if (step === 4) {
        engine.playTone({ f1: 520, f2: 140, duration: 0.18, type: 'sine', volume: 0.13, priority: AudioPriority.NORMAL });
      }
      return;
    }
    if (skill === 'Z') {
      engine.playTone({ f1: 380, f2: 150, duration: 0.14, type: 'triangle', volume: 0.15, priority: AudioPriority.NORMAL });
      engine.playNoise({ duration: 0.14, freq1: 2200, freq2: 720, filterType: 'bandpass', q: 2.6, volume: 0.13, pink: true, priority: AudioPriority.NORMAL });
      return;
    }
    if (skill === 'X') {
      // Vô Hạ Hạn spatial barrier hum
      engine.playTone({ f1: 260, f2: 540, duration: 0.28, type: 'sine', volume: 0.14, priority: AudioPriority.HIGH });
      engine.playTone({ f1: 780, f2: 1120, duration: 0.24, delay: 0.04, type: 'sine', volume: 0.08, priority: AudioPriority.NORMAL });
      return;
    }
    if (skill === 'C' || skill === 'V') {
      engine.playTone({ f1: skill === 'V' ? 240 : 480, f2: skill === 'V' ? 880 : 180, duration: 0.28, type: 'sine', volume: 0.16, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.24, freq1: 1200, freq2: 2800, filterType: 'bandpass', q: 2.4, volume: 0.14, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    if (skill === 'B') {
      engine.playTone({ f1: 110, f2: 420, duration: 0.42, type: 'sine', volume: 0.2, priority: AudioPriority.HIGH });
      engine.playNoise({ duration: 0.38, freq1: 520, freq2: 2400, filterType: 'bandpass', q: 3.0, volume: 0.18, pink: true, priority: AudioPriority.HIGH });
      return;
    }
    // F: Thuấn Bộ Phá Không (kính vỡ + dịch chuyển không gian)
    engine.playTone({ f1: 280, f2: 95, duration: 0.14, type: 'sine', volume: 0.12, priority: AudioPriority.NORMAL });
    engine.playTone({ f1: 2450, f2: 1850, duration: 0.08, type: 'triangle', volume: 0.11, priority: AudioPriority.NORMAL });
    engine.playTone({ f1: 3650, f2: 2900, duration: 0.09, delay: 0.025, type: 'sine', volume: 0.1, priority: AudioPriority.NORMAL });
    engine.playTone({ f1: 4480, f2: 3400, duration: 0.11, delay: 0.05, type: 'sine', volume: 0.085, priority: AudioPriority.LOW });
    engine.playNoise({
      duration: 0.18,
      freq1: 5600,
      freq2: 1900,
      filterType: 'bandpass',
      q: 2.2,
      volume: 0.15,
      pink: false,
      priority: AudioPriority.NORMAL,
    });
  },
  playImpact(engine, heavy) {
    engine.playTone({
      f1: heavy ? 160 : 280,
      f2: heavy ? 52 : 95,
      duration: heavy ? 0.24 : 0.11,
      type: 'triangle',
      volume: heavy ? 0.19 : 0.13,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
    engine.playNoise({
      duration: heavy ? 0.2 : 0.09,
      freq1: 1800,
      freq2: 620,
      filterType: 'bandpass',
      q: 2.2,
      volume: heavy ? 0.16 : 0.11,
      pink: true,
      priority: heavy ? AudioPriority.HIGH : AudioPriority.NORMAL,
    });
  },
  playJump(engine, isDoubleJump) {
    engine.playTone({ f1: isDoubleJump ? 320 : 210, f2: isDoubleJump ? 680 : 390, duration: 0.13, type: 'sine', volume: 0.09, priority: AudioPriority.LOW });
  },
  playBlock(engine) {
    engine.playTone({ f1: 720, f2: 1140, duration: 0.14, type: 'sine', volume: 0.12 });
    engine.playNoise({ duration: 0.12, freq1: 2400, freq2: 1200, filterType: 'highpass', q: 1.8, volume: 0.09, pink: false });
  },
};

export const ELEMENT_AUDIO_PROFILES: Record<ElementType, ElementAudioProfile> = {
  water: waterProfile,
  hydro: waterProfile,
  fire: fireProfile,
  earth: earthProfile,
  lightning: lightningProfile,
  wind: windProfile,
  wood: woodProfile,
  spirit: woodProfile,
  void: voidProfile,
};
