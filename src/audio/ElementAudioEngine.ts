export const AUDIO_LIMITS = {
  /** Hard cap on total simultaneous active Web Audio voices (oscillators + noise sources). */
  MAX_CONCURRENT_VOICES: 14,
  /** Hard cap on simultaneous filtered noise sources (prevents high-frequency mud/crackle). */
  MAX_CONCURRENT_NOISE: 5,
  /** Hard cap on simultaneous tonal oscillators. */
  MAX_CONCURRENT_OSCILLATORS: 10,
  /** Master output gain after soft-clipper & brickwall limiter. */
  MASTER_GAIN: 0.78,
  /** Minimum envelope attack (seconds) to eliminate zero-crossing clicks. */
  MIN_ATTACK_SEC: 0.005,
} as const;

export const enum AudioPriority {
  LOW = 1,
  NORMAL = 2,
  HIGH = 3,
}

export interface ToneOptions {
  f1: number;
  f2: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  volume?: number;
  priority?: AudioPriority;
  attack?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterQ?: number;
  linearDecay?: boolean;
}

export interface NoiseOptions {
  duration: number;
  delay?: number;
  freq1: number;
  freq2?: number;
  filterType?: BiquadFilterType;
  q?: number;
  volume?: number;
  priority?: AudioPriority;
  /** True = warm 1/f pink noise (fire/wind/water/earth); false = crisp white noise (lightning/shatter). */
  pink?: boolean;
  attack?: number;
}

interface ActiveVoice {
  id: number;
  kind: 'osc' | 'noise';
  priority: AudioPriority;
  startedAt: number;
  endsAt: number;
  stop: (fadeOutNow: number) => void;
}

/**
 * Shared Web Audio API engine & voice limiter for all 5 elements.
 * Enforces strict concurrency limits, smooth attack/release envelopes,
 * per-event deduplication cooldowns, soft-clipping, and brickwall limiting
 * so heavy teamfights and multi-hit skills never clip or crackle ("không rè").
 */
export class ElementAudioEngine {
  private ctx: AudioContext | null = null;
  private voiceBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private activeVoices = new Set<ActiveVoice>();
  private cooldownMap = new Map<string, number>();
  private nextVoiceId = 1;
  private _muted = false;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(value: boolean) {
    this._muted = value;
    if (value) {
      this.stopAll();
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        value ? 0 : AUDIO_LIMITS.MASTER_GAIN,
        now,
        0.015
      );
    }
  }

  public unlock(): AudioContext | null {
    return this.ensureContext();
  }

  public ensureContext(): AudioContext | null {
    if (this._muted) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.buildMasterChain(this.ctx);
      this.buildNoiseBuffers(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        /* Autoplay policy may wait for next gesture */
      });
    }

    return this.ctx;
  }

  private buildMasterChain(ctx: AudioContext) {
    const now = ctx.currentTime;

    // 1. Voice summing bus
    const voiceBus = ctx.createGain();
    voiceBus.gain.setValueAtTime(1.0, now);

    // 2. High-pass filter (35 Hz) removes DC offset & sub-audible rumble that rattles speakers
    const dcBlocker = ctx.createBiquadFilter();
    dcBlocker.type = 'highpass';
    dcBlocker.frequency.setValueAtTime(35, now);
    dcBlocker.Q.setValueAtTime(0.7, now);

    // 3. Glue compressor smooths busy multi-element clashes
    const glueComp = ctx.createDynamicsCompressor();
    glueComp.threshold.setValueAtTime(-18, now);
    glueComp.knee.setValueAtTime(16, now);
    glueComp.ratio.setValueAtTime(4, now);
    glueComp.attack.setValueAtTime(0.003, now);
    glueComp.release.setValueAtTime(0.16, now);

    // 4. Smooth tanh soft-clipper prevents harsh digital square-wave clipping
    const softClipper = ctx.createWaveShaper();
    softClipper.curve = this.createSoftClipCurve();
    softClipper.oversample = '2x';

    // 5. Fast brickwall safety limiter catches any remaining 1ms transient spike
    const safetyLimiter = ctx.createDynamicsCompressor();
    safetyLimiter.threshold.setValueAtTime(-3, now);
    safetyLimiter.knee.setValueAtTime(0, now);
    safetyLimiter.ratio.setValueAtTime(20, now);
    safetyLimiter.attack.setValueAtTime(0.001, now);
    safetyLimiter.release.setValueAtTime(0.08, now);

    // 6. Master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(
      this._muted ? 0 : AUDIO_LIMITS.MASTER_GAIN,
      now
    );

    voiceBus.connect(dcBlocker);
    dcBlocker.connect(glueComp);
    glueComp.connect(softClipper);
    softClipper.connect(safetyLimiter);
    safetyLimiter.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.voiceBus = voiceBus;
    this.masterGain = masterGain;
  }

  private createSoftClipCurve(): Float32Array<ArrayBuffer> {
    const samples = 2048;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const drive = 1.25;
    const norm = Math.tanh(drive);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  private buildNoiseBuffers(ctx: AudioContext) {
    const len = Math.floor(ctx.sampleRate * 2.0);

    // Crisp white noise (for lightning arcs, crystal shatters)
    const whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const whiteData = whiteBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = whiteBuf;

    // Warm 1/f pink noise (Paul Kellet's filter) for fire, wind, water, earth
    const pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const pinkData = pinkBuf.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
      b6 = white * 0.115926;
      pinkData[i] = Math.max(-0.98, Math.min(0.98, sample));
    }
    this.pinkNoiseBuffer = pinkBuf;
  }

  /**
   * Event-level debounce to prevent same-frame phase-locked stacking
   * (e.g. hitting 4 targets in 1 frame or shattering multiple crystals).
   */
  public tryAcquireCooldown(key: string, minIntervalMs: number): boolean {
    if (this._muted) return false;
    const nowMs = performance.now();
    const lastMs = this.cooldownMap.get(key) ?? -Infinity;
    if (nowMs - lastMs < minIntervalMs) {
      return false;
    }
    this.cooldownMap.set(key, nowMs);

    // Keep cooldown map bounded
    if (this.cooldownMap.size > 128) {
      for (const [k, t] of this.cooldownMap) {
        if (nowMs - t > 2000) this.cooldownMap.delete(k);
      }
    }
    return true;
  }

  public getActiveVoiceCount(): number {
    this.pruneExpiredVoices();
    return this.activeVoices.size;
  }

  private pruneExpiredVoices() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.activeVoices) {
      if (now >= v.endsAt + 0.04) {
        this.activeVoices.delete(v);
      }
    }
  }

  private acquireVoiceSlot(
    kind: 'osc' | 'noise',
    priority: AudioPriority
  ): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    this.pruneExpiredVoices();

    let noiseCount = 0;
    let oscCount = 0;
    for (const v of this.activeVoices) {
      if (v.kind === 'noise') noiseCount++;
      else oscCount++;
    }

    const totalFull =
      this.activeVoices.size >= AUDIO_LIMITS.MAX_CONCURRENT_VOICES;
    const kindFull =
      kind === 'noise'
        ? noiseCount >= AUDIO_LIMITS.MAX_CONCURRENT_NOISE
        : oscCount >= AUDIO_LIMITS.MAX_CONCURRENT_OSCILLATORS;

    if (!totalFull && !kindFull) {
      return true;
    }

    // Drop low-priority clutter immediately when busy
    if (priority <= AudioPriority.LOW) {
      return false;
    }

    // Try graceful voice stealing on the oldest voice with priority <= incoming
    let candidate: ActiveVoice | null = null;
    for (const v of this.activeVoices) {
      if (kindFull && v.kind !== kind) continue;
      if (v.priority > priority) continue;
      if (!candidate || v.priority < candidate.priority || v.startedAt < candidate.startedAt) {
        candidate = v;
      }
    }

    // If still none of same kind and totalFull, steal oldest lower-priority voice of any kind
    if (!candidate && totalFull) {
      for (const v of this.activeVoices) {
        if (v.priority > priority) continue;
        if (!candidate || v.priority < candidate.priority || v.startedAt < candidate.startedAt) {
          candidate = v;
        }
      }
    }

    if (!candidate) {
      return false;
    }

    this.activeVoices.delete(candidate);
    candidate.stop(ctx.currentTime);
    return true;
  }

  /**
   * Scales voice volume gently based on current polyphony so summed voices never overload the bus.
   */
  private computeHeadroomScale(): number {
    const n = this.activeVoices.size;
    if (n <= 3) return 1.0;
    return Math.max(0.42, Math.min(1.0, 1 / Math.sqrt(n / 3.2)));
  }

  private clampFreq(ctx: AudioContext, freq: number): number {
    const maxFreq = Math.max(2000, ctx.sampleRate * 0.44);
    return Math.max(28, Math.min(maxFreq, freq));
  }

  public playTone(opts: ToneOptions) {
    const ctx = this.ensureContext();
    const out = this.voiceBus;
    if (!ctx || !out) return;

    const priority = opts.priority ?? AudioPriority.NORMAL;
    if (!this.acquireVoiceSlot('osc', priority)) return;

    const delay = Math.max(0, opts.delay ?? 0);
    const dur = Math.max(0.03, opts.duration);
    const attack = Math.max(AUDIO_LIMITS.MIN_ATTACK_SEC, opts.attack ?? 0.008);
    const startTime = Math.max(ctx.currentTime + 0.002, ctx.currentTime + delay);
    const peakTime = Math.min(startTime + dur * 0.6, startTime + attack);
    const stopTime = startTime + dur + 0.025;

    const vol =
      Math.max(0.005, Math.min(0.45, opts.volume ?? 0.14)) *
      this.computeHeadroomScale();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const nodes: AudioNode[] = [osc, gain];

    osc.type = opts.type ?? 'sine';
    const f1 = this.clampFreq(ctx, opts.f1);
    const f2 = this.clampFreq(ctx, opts.f2);
    osc.frequency.setValueAtTime(f1, startTime);
    if (Math.abs(f2 - f1) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(f2, startTime + dur);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, peakTime);
    if (opts.linearDecay) {
      gain.gain.linearRampToValueAtTime(0.0001, startTime + dur);
    } else {
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    }

    if (opts.filterType && opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(this.clampFreq(ctx, opts.filterFreq), startTime);
      if (opts.filterQ !== undefined) {
        filter.Q.setValueAtTime(Math.max(0.2, Math.min(14, opts.filterQ)), startTime);
      }
      nodes.push(filter);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(out);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoices.delete(voice);
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    };

    const voice: ActiveVoice = {
      id: this.nextVoiceId++,
      kind: 'osc',
      priority,
      startedAt: startTime,
      endsAt: stopTime,
      stop: (fadeNow: number) => {
        try {
          gain.gain.cancelScheduledValues(fadeNow);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), fadeNow);
          gain.gain.linearRampToValueAtTime(0.0001, fadeNow + 0.012);
          osc.stop(fadeNow + 0.016);
        } catch {
          cleanup();
        }
      },
    };

    this.activeVoices.add(voice);
    osc.onended = cleanup;
    osc.start(startTime);
    osc.stop(stopTime);
  }

  public playNoise(opts: NoiseOptions) {
    const ctx = this.ensureContext();
    const out = this.voiceBus;
    if (!ctx || !out) return;

    const buffer = opts.pink !== false ? this.pinkNoiseBuffer : this.whiteNoiseBuffer;
    if (!buffer) return;

    const priority = opts.priority ?? AudioPriority.NORMAL;
    if (!this.acquireVoiceSlot('noise', priority)) return;

    const delay = Math.max(0, opts.delay ?? 0);
    const dur = Math.max(0.03, opts.duration);
    const attack = Math.max(
      AUDIO_LIMITS.MIN_ATTACK_SEC,
      opts.attack ?? Math.min(0.025, dur * 0.18)
    );
    const startTime = Math.max(ctx.currentTime + 0.002, ctx.currentTime + delay);
    const peakTime = Math.min(startTime + dur * 0.55, startTime + attack);
    const stopTime = startTime + dur + 0.025;

    const vol =
      Math.max(0.005, Math.min(0.45, opts.volume ?? 0.14)) *
      this.computeHeadroomScale();

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // Slight random offset prevents identical phase-correlated noise bursts
    const maxOffset = Math.max(0, buffer.duration - Math.min(dur + 0.05, buffer.duration));
    const offset = maxOffset > 0.05 ? Math.random() * maxOffset : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(Math.max(0.2, Math.min(12, opts.q ?? 1.4)), startTime);

    const f1 = this.clampFreq(ctx, opts.freq1);
    const f2 = opts.freq2 !== undefined ? this.clampFreq(ctx, opts.freq2) : f1;
    filter.frequency.setValueAtTime(f1, startTime);
    if (Math.abs(f2 - f1) > 1) {
      filter.frequency.exponentialRampToValueAtTime(f2, startTime + dur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, peakTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    const nodes: AudioNode[] = [src, filter, gain];
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoices.delete(voice);
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    };

    const voice: ActiveVoice = {
      id: this.nextVoiceId++,
      kind: 'noise',
      priority,
      startedAt: startTime,
      endsAt: stopTime,
      stop: (fadeNow: number) => {
        try {
          gain.gain.cancelScheduledValues(fadeNow);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), fadeNow);
          gain.gain.linearRampToValueAtTime(0.0001, fadeNow + 0.012);
          src.stop(fadeNow + 0.016);
        } catch {
          cleanup();
        }
      },
    };

    this.activeVoices.add(voice);
    src.onended = cleanup;
    src.start(startTime, offset, dur + 0.03);
    src.stop(stopTime);
  }

  public stopAll() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const snapshot = Array.from(this.activeVoices);
    this.activeVoices.clear();
    for (const v of snapshot) {
      v.stop(now);
    }
  }
}

export const sharedElementAudio = new ElementAudioEngine();
