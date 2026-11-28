/**
 * AudioEngine — Système audio procédural pour Rebond Étoilé
 * Créé par Geoffroy
 * Génère musique d'ambiance et effets sonores via Web Audio API
 */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicInterval: ReturnType<typeof setInterval> | null = null;
  private musicPlaying = false;
  private musicVolume = 0.15;
  private sfxVolume = 0.5;

  init() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.masterGain);
  }

  resume() {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // ── Musique d'ambiance ──────────────────────────────────────────────

  startMusic() {
    if (this.musicPlaying || !this.ctx) return;
    this.musicPlaying = true;

    // Accord de fond doux avec des pads
    const chords = [
      [261.63, 329.63, 392.00], // C maj
      [293.66, 369.99, 440.00], // D maj
      [220.00, 277.18, 329.63], // A min
      [246.94, 311.13, 369.99], // B dim
      [261.63, 311.13, 392.00], // C min
      [196.00, 246.94, 293.66], // G maj
    ];

    let chordIdx = 0;
    let noteIdx = 0;

    const playPad = () => {
      if (!this.ctx || !this.musicGain) return;
      const chord = chords[chordIdx % chords.length];
      const now = this.ctx.currentTime;

      chord.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        const filter = this.ctx!.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.value = freq * 0.5;
        filter.type = 'lowpass';
        filter.frequency.value = 800;
        filter.Q.value = 1;

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 1.5);
        gain.gain.linearRampToValueAtTime(0, now + 4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain!);

        osc.start(now);
        osc.stop(now + 4.5);
      });

      // Mélodie douce
      const scale = [0, 2, 4, 5, 7, 9, 11, 12];
      const baseFreq = chord[noteIdx % chord.length];
      const scaleNote = scale[(noteIdx * 3) % scale.length];
      const melodyFreq = baseFreq * Math.pow(2, scaleNote / 12);

      const osc2 = this.ctx!.createOscillator();
      const gain2 = this.ctx!.createGain();
      osc2.type = 'triangle';
      osc2.frequency.value = melodyFreq * 2;

      gain2.gain.setValueAtTime(0, now + 0.5);
      gain2.gain.linearRampToValueAtTime(0.04, now + 0.8);
      gain2.gain.linearRampToValueAtTime(0, now + 2.5);

      osc2.connect(gain2);
      gain2.connect(this.musicGain!);
      osc2.start(now + 0.5);
      osc2.stop(now + 3);

      noteIdx++;
      if (noteIdx % 4 === 0) chordIdx++;
    };

    playPad();
    this.musicInterval = setInterval(playPad, 3500);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  // ── Effets sonores ──────────────────────────────────────────────────

  playPegHit(color: string, combo: number) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Fréquence qui monte avec le combo
    const baseFreqs: Record<string, number> = {
      blue: 523.25,
      green: 587.33,
      red: 659.25,
      purple: 698.46,
      gold: 880.00,
    };
    const base = baseFreqs[color] || 523.25;
    const comboBoost = Math.min(combo, 20) * 30;
    const freq = base + comboBoost;

    // Oscillateur principal
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = color === 'gold' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, now + 0.15);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.35);

    // Harmonique brillante
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;

    gain2.gain.setValueAtTime(0.06, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now);
    osc2.stop(now + 0.2);
  }

  playBounce() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playWallBounce() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playBucketCatch() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Fanfare de victoire !
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;

      const start = now + i * 0.12;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  playLaunch() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playGameOver() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Son descendant triste
    const notes = [440, 349, 293, 220];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;

      const start = now + i * 0.3;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  playClearAll() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Triomphe !
    for (let i = 0; i < 8; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 523.25 * Math.pow(2, i / 7);

      const start = now + i * 0.08;
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.6);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.65);
    }
  }

  setMusicVolume(v: number) {
    this.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  }

  setSfxVolume(v: number) {
    this.sfxVolume = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }

  getMusicVolume() { return this.musicVolume; }
  getSfxVolume() { return this.sfxVolume; }
}

export const audioEngine = new AudioEngine();
