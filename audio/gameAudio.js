// Zero-asset procedural Web Audio SFX engine for core Tsum puzzle gameplay.
// Safe no-op in headless/Node environments and automatically silent for CPU / AI learning.

const SFX_STORAGE_KEY = 'tsumtsumfile_sfx_muted_v1';

// C major pentatonic scale spanning 2+ octaves (C5 .. C7) for pleasant rising chain links
const CHAIN_PENTATONIC_HZ = Object.freeze([
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.00, // A6
  2093.00, // C7
  2349.32, // D7
  2637.02  // E7
]);

export function getChainLinkFrequency(chainCount) {
  const idx = Math.max(0, Math.min(CHAIN_PENTATONIC_HZ.length - 1, Math.floor((Number(chainCount) || 1) - 1)));
  return CHAIN_PENTATONIC_HZ[idx];
}

export class GameAudio {
  constructor(game) {
    this.game = game;
    this.context = null;
    this.output = null;
    this.failed = false;
    this.voices = new Set();
    this.maxVoices = 16;
    this.muted = this._loadMuted();
    this._lastCountdownSec = null;
  }

  _canUseStorage() {
    return this.game?.persistenceEnabled !== false && this.game?.role !== 'cpu';
  }

  _loadMuted() {
    if (!this._canUseStorage()) return false;
    try {
      return globalThis.localStorage?.getItem(SFX_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  isMuted() {
    return !!this.muted;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (!this._canUseStorage()) return this.muted;
    try {
      globalThis.localStorage?.setItem(SFX_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted contexts
    }
    return this.muted;
  }

  toggleMuted() {
    return this.setMuted(!this.muted);
  }

  canPlay() {
    if (this.failed || this.muted) return false;
    if (!this.game) return false;
    if (this.game.role === 'cpu' || this.game.aiLearningMode || this.game.paused) return false;
    return true;
  }

  unlock() {
    if (this.failed || this.game?.role === 'cpu') return;
    try {
      const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContextClass) return;
      this.context ||= new AudioContextClass();
      if (!this.output) {
        const limiter = this.context.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.knee.value = 10;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;
        const master = this.context.createGain();
        master.gain.value = 0.55;
        master.connect(limiter);
        limiter.connect(this.context.destination);
        this.output = master;
      }
      if (this.context.state === 'suspended') {
        this.context.resume()?.catch(() => {});
      }
    } catch {
      this.failed = true;
    }
  }

  tone(frequency, duration, gain, endFrequency = frequency, shape = 'sine', delay = 0) {
    if (!this.canPlay()) return false;
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || this.voices.size >= this.maxVoices) return false;
    try {
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      const now = ctx.currentTime + Math.max(0, delay);
      const dur = Math.max(0.015, duration);
      oscillator.type = shape;
      oscillator.frequency.setValueAtTime(Math.max(20, frequency), now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + dur);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.linearRampToValueAtTime(Math.max(0.001, gain), now + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      oscillator.connect(envelope);
      envelope.connect(this.output || ctx.destination);
      this.voices.add(oscillator);
      oscillator.onended = () => {
        this.voices.delete(oscillator);
        try { oscillator.disconnect(); envelope.disconnect(); } catch {}
      };
      oscillator.start(now);
      oscillator.stop(now + dur + 0.015);
      return true;
    } catch {
      return false;
    }
  }

  noiseBurst(duration = 0.14, gain = 0.06, startFreq = 1800, endFreq = 180, delay = 0) {
    if (!this.canPlay()) return false;
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || this.voices.size >= this.maxVoices) return false;
    try {
      const dur = Math.max(0.02, duration);
      const length = Math.max(1, Math.ceil(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        samples[i] = (Math.random() * 2 - 1) * ((1 - i / length) ** 2);
      }
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const envelope = ctx.createGain();
      const now = ctx.currentTime + Math.max(0, delay);
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.max(60, startFreq), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + dur);
      envelope.gain.setValueAtTime(Math.max(0.001, gain), now);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      source.connect(filter);
      filter.connect(envelope);
      envelope.connect(this.output || ctx.destination);
      this.voices.add(source);
      source.onended = () => {
        this.voices.delete(source);
        try { source.disconnect(); filter.disconnect(); envelope.disconnect(); } catch {}
      };
      source.start(now);
      return true;
    } catch {
      return false;
    }
  }

  playChainLink(chainCount, { bombReady = false } = {}) {
    const freq = getChainLinkFrequency(chainCount);
    this.tone(freq, 0.085, 0.09, freq * 1.03, 'triangle');
    if (bombReady) {
      this.tone(freq * 1.5, 0.11, 0.045, freq * 1.54, 'sine', 0.015);
    }
  }

  playChainBacktrack(chainCount) {
    const freq = getChainLinkFrequency(chainCount);
    this.tone(freq * 1.08, 0.065, 0.055, freq * 0.88, 'sine');
  }

  playClear(effectiveCount, { source = 'chain', isBombCancel = false } = {}) {
    const count = Math.max(1, Number(effectiveCount) || 1);
    const baseHz = Math.min(1200, 420 + count * 22);
    // Crisp pop
    this.tone(baseHz, 0.09, 0.095, baseHz * 1.38, 'triangle');
    if (count >= 7) {
      // Bomb-threshold / mid clear harmonic sparkle
      this.tone(baseHz * 1.25, 0.13, 0.06, baseHz * 1.5, 'sine', 0.025);
    }
    if (count >= 15) {
      // Big clear warm punch + triad shimmer
      this.tone(135, 0.16, 0.11, 58, 'sine');
      this.tone(baseHz * 1.5, 0.16, 0.055, baseHz * 2.0, 'triangle', 0.04);
    }
    if (count >= 25) {
      this.noiseBurst(0.14, 0.055, 2400, 260);
    }
    if (isBombCancel) {
      this.playBombCancel();
    }
  }

  playBomb(bombType = 'normal', chainLength = 1) {
    const esc = Math.min(4, Math.max(1, Number(chainLength) || 1));
    const punchFreq = 128 + esc * 10;
    this.tone(punchFreq, 0.18, 0.14, 42, 'sine');
    this.noiseBurst(0.16, 0.08, 2200, 160);

    if (bombType === 'time') {
      this.tone(1046.5, 0.18, 0.065, 1318.5, 'triangle', 0.03);
      this.tone(1567.98, 0.22, 0.055, 1567.98, 'sine', 0.07);
    } else if (bombType === 'coin') {
      this.tone(2217.46, 0.08, 0.055, 2637.02, 'sine', 0.02);
      this.tone(3135.96, 0.14, 0.05, 3520.0, 'sine', 0.075);
    } else if (bombType === 'score' || bombType === 'star') {
      this.tone(880, 0.12, 0.055, 1318.5, 'triangle', 0.02);
      this.tone(1318.5, 0.16, 0.05, 1760, 'sine', 0.06);
    }
  }

  playBombCancel() {
    this.tone(920, 0.075, 0.08, 1840, 'triangle');
    this.tone(1480, 0.095, 0.055, 2220, 'sine', 0.02);
  }

  playComboMilestone(level = 1) {
    const base = 659.25 * (1 + Math.min(4, level) * 0.12);
    this.tone(base, 0.1, 0.065, base * 1.25, 'triangle');
    this.tone(base * 1.5, 0.14, 0.055, base * 1.5, 'sine', 0.045);
  }

  playSkillReady() {
    this.tone(659.25, 0.11, 0.075, 659.25, 'triangle');
    this.tone(987.77, 0.18, 0.085, 1046.5, 'triangle', 0.075);
  }

  playSkillActivate() {
    this.tone(523.25, 0.14, 0.09, 783.99, 'triangle');
    this.tone(783.99, 0.16, 0.085, 1046.5, 'triangle', 0.05);
    this.tone(1046.5, 0.24, 0.08, 1567.98, 'sine', 0.1);
  }

  playFeverStart() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this.tone(hz, 0.16, 0.08, hz * 1.02, 'triangle', i * 0.055);
    });
  }

  playCountdownTick(secondsLeft) {
    const sec = Math.ceil(Number(secondsLeft) || 0);
    if (sec < 1 || sec > 5) {
      this._lastCountdownSec = null;
      return;
    }
    if (this._lastCountdownSec === sec) return;
    this._lastCountdownSec = sec;
    const hz = sec === 1 ? 1174.66 : 880;
    this.tone(hz, 0.065, 0.07, hz * 0.94, 'triangle');
  }

  playResultFanfare(options = {}) {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this.tone(hz, 0.22, 0.075, hz, 'triangle', i * 0.08);
    });
    if (options.isNewRecord) {
      const sparkle = [1318.51, 1567.98, 2093.0];
      sparkle.forEach((hz, i) => {
        this.tone(hz, 0.24, 0.065, hz * 1.015, 'sine', 0.34 + i * 0.065);
      });
    }
  }

  resetRun() {
    this._lastCountdownSec = null;
  }

  destroy() {
    for (const voice of this.voices) {
      try { voice.stop?.(); voice.disconnect?.(); } catch {}
    }
    this.voices.clear();
    if (this.context && typeof this.context.close === 'function') {
      try { this.context.close().catch?.(() => {}); } catch {}
    }
    this.context = null;
    this.output = null;
  }
}
