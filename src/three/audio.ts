const MAJOR_SCALE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12];

export class KidsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private muted = false;
  private activePourSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.65,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.streamDest ? this.streamDest.stream : null;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    pitchEnd?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (pitchEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, pitchEnd),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playAnimalPop(index: number, baseMidi = 60) {
    const offset = MAJOR_SCALE_OFFSETS[index % MAJOR_SCALE_OFFSETS.length];
    const freq = this.midiToFreq(baseMidi + offset);
    // Cute cartoon pop + marimba chime
    this.playTone(220, 0.11, 'sine', 0.28, 0, 520);
    this.playTone(freq, 0.34, 'triangle', 0.32, 0.04);
    this.playTone(freq * 2, 0.18, 'sine', 0.12, 0.05);
  }

  playCupLand(index: number, baseMidi = 60) {
    const offset = MAJOR_SCALE_OFFSETS[index % MAJOR_SCALE_OFFSETS.length];
    const rootFreq = this.midiToFreq(baseMidi + offset);
    // Ceramic clink + cheerful sparkle arpeggio
    this.playTone(1380, 0.09, 'sine', 0.18, 0, 1180);
    this.playTone(2150, 0.07, 'triangle', 0.1, 0.01);
    this.playTone(rootFreq, 0.28, 'triangle', 0.26, 0.03);
    this.playTone(rootFreq * 1.25, 0.26, 'sine', 0.18, 0.09);
    this.playTone(rootFreq * 1.5, 0.32, 'sine', 0.2, 0.15);
  }

  playAnimalCheer(index: number, baseMidi = 60) {
    const offset = MAJOR_SCALE_OFFSETS[index % MAJOR_SCALE_OFFSETS.length];
    const freq = this.midiToFreq(baseMidi + offset + 12);
    this.playTone(freq * 0.85, 0.12, 'sine', 0.22, 0, freq * 1.15);
    this.playTone(freq, 0.24, 'triangle', 0.18, 0.06);
  }

  playFinaleFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.45, 'triangle', 0.24, idx * 0.09);
      this.playTone(f * 1.5, 0.35, 'sine', 0.09, idx * 0.09 + 0.03);
    });
  }

  stopPourSound() {
    if (this.activePourSource) {
      try {
        this.activePourSource.stop();
        this.activePourSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.activePourSource = null;
    }
  }

  playMilkPour(durationSec: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.stopPourSound();

    const dur = Math.max(1.2, Math.min(12, durationSec));
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Soft pink-ish filtered noise for creamy liquid pour
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 1.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.9;

    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1120, now + dur * 0.72);
    filter.frequency.exponentialRampToValueAtTime(760, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.25);
    gain.gain.setValueAtTime(0.13, now + Math.max(0.3, dur - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.onended = () => {
      if (this.activePourSource === src) {
        this.activePourSource = null;
      }
    };

    src.start(now);
    src.stop(now + dur + 0.02);
    this.activePourSource = src;

    // Gentle creamy milk bubbles
    const bubbleCount = Math.min(6, Math.max(3, Math.floor(dur * 0.7)));
    for (let i = 0; i < bubbleCount; i++) {
      const delay = 0.35 + (i / bubbleCount) * (dur * 0.75);
      const baseF = 360 + ((i * 110) % 280);
      this.playTone(baseF, 0.09, 'sine', 0.045, delay, baseF * 1.45);
    }
  }

  playLatteSparkle(index: number, baseMidi = 60) {
    const offset = MAJOR_SCALE_OFFSETS[index % MAJOR_SCALE_OFFSETS.length];
    const freq = this.midiToFreq(baseMidi + offset + 12);
    this.playTone(freq, 0.24, 'sine', 0.16, 0);
    this.playTone(freq * 1.25, 0.24, 'sine', 0.14, 0.08);
    this.playTone(freq * 1.5, 0.34, 'triangle', 0.18, 0.16);
  }

  startMusicLoop() {
    if (this.musicTimer !== null) return;
    this.ensureContext();
    const melody = [60, 64, 67, 64, 69, 67, 64, 62, 60, 64, 67, 72, 71, 69, 67, 62];
    const bass = [48, 48, 53, 53, 55, 55, 48, 55];
    this.musicStep = 0;

    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const m = melody[this.musicStep % melody.length];
      this.playTone(this.midiToFreq(m + 12), 0.24, 'sine', 0.075);
      if (this.musicStep % 2 === 0) {
        const b = bass[Math.floor(this.musicStep / 2) % bass.length];
        this.playTone(this.midiToFreq(b), 0.32, 'triangle', 0.065);
      }
      this.musicStep += 1;
    }, 340);
  }

  stopMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  dispose() {
    this.stopPourSound();
    this.stopMusicLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.streamDest = null;
  }
}
