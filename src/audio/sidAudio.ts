// Authentischer C64 MOS 6581 SID-inspirierter Web-Audio-Synthesizer (3 Stimmen + Rauschen)

class SidAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = false;
  private musicTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled() {
    return this.sfxEnabled;
  }

  public isMusicEnabled() {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startTheme();
    } else {
      this.stopTheme();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    if (!this.sfxEnabled && !this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume = 0.12, delay = 0, filterFreq = 1400) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // 8-bit gestuftes LFSR-ähnliches Rauschen
    let last = 0;
    for (let i = 0; i < sampleCount; i++) {
      if (i % 3 === 0) {
        last = Math.random() * 2 - 1;
      }
      data[i] = last;
    }

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // --- Authentische 8-Bit Soundeffekte ---

  public keyClick() {
    if (!this.sfxEnabled) return;
    this.playTone(920, 0.035, 'square', 0.045);
  }

  public bootBeep() {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.06, 'square', 0.06, 0);
    this.playTone(660, 0.08, 'square', 0.06, 0.07);
    this.playTone(880, 0.12, 'square', 0.05, 0.16);
  }

  public stepMove(hasCar: boolean) {
    if (!this.sfxEnabled) return;
    if (hasCar) {
      this.playTone(110, 0.06, 'sawtooth', 0.05, 0, 165);
    } else {
      this.playTone(220, 0.03, 'triangle', 0.06, 0, 140);
    }
  }

  public enterBuilding() {
    if (!this.sfxEnabled) return;
    this.playTone(330, 0.06, 'square', 0.05, 0);
    this.playTone(494, 0.09, 'square', 0.05, 0.06);
  }

  public cash() {
    if (!this.sfxEnabled) return;
    this.playTone(988, 0.07, 'square', 0.07, 0);
    this.playTone(1319, 0.16, 'square', 0.07, 0.065);
  }

  public error() {
    if (!this.sfxEnabled) return;
    this.playTone(180, 0.11, 'sawtooth', 0.07, 0);
    this.playTone(130, 0.16, 'sawtooth', 0.07, 0.11);
  }

  public gunshot(rapid = false) {
    if (!this.sfxEnabled) return;
    if (rapid) {
      // Tommy Gun Salve
      for (let i = 0; i < 4; i++) {
        this.playNoise(0.06, 0.13, i * 0.065, 2200);
        this.playTone(180, 0.04, 'sawtooth', 0.07, i * 0.065, 65);
      }
    } else {
      this.playNoise(0.11, 0.15, 0, 1900);
      this.playTone(240, 0.06, 'square', 0.08, 0, 55);
    }
  }

  public explosion() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.42, 0.22, 0, 900);
    this.playTone(95, 0.35, 'sawtooth', 0.12, 0, 28);
  }

  public hit() {
    if (!this.sfxEnabled) return;
    this.playTone(150, 0.09, 'sawtooth', 0.09, 0, 52);
    this.playNoise(0.06, 0.09, 0, 800);
  }

  public siren() {
    if (!this.sfxEnabled) return;
    this.playTone(620, 0.18, 'square', 0.06, 0, 840);
    this.playTone(840, 0.18, 'square', 0.06, 0.18, 620);
    this.playTone(620, 0.18, 'square', 0.05, 0.36, 840);
  }

  public jailDoor() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.18, 0.18, 0, 650);
    this.playTone(110, 0.2, 'square', 0.09, 0.02, 42);
  }

  public rouletteTick() {
    if (!this.sfxEnabled) return;
    this.playTone(1150, 0.02, 'triangle', 0.04);
  }

  public fanfare() {
    if (!this.sfxEnabled) return;
    const notes = [392, 494, 587, 784];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.28 : 0.09, 'square', 0.065, idx * 0.09);
    });
  }

  public rankUp() {
    if (!this.sfxEnabled) return;
    const notes = [330, 392, 523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 5 ? 0.34 : 0.075, 'square', 0.07, idx * 0.075);
    });
  }

  public lossJingle() {
    if (!this.sfxEnabled) return;
    const notes = [330, 311, 294, 247];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.32 : 0.11, 'sawtooth', 0.06, idx * 0.11);
    });
  }

  public lockClick() {
    if (!this.sfxEnabled) return;
    this.playTone(1480, 0.035, 'square', 0.065, 0, 980);
  }

  public safeOpen() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.14, 0.1, 0, 750);
    this.playTone(523, 0.08, 'square', 0.07, 0.09);
    this.playTone(659, 0.08, 'square', 0.07, 0.17);
    this.playTone(1046, 0.24, 'square', 0.08, 0.25);
  }

  public spark() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.08, 0.12, 0, 3200);
    this.playTone(760, 0.06, 'sawtooth', 0.06, 0.02, 1320);
  }

  public alarm() {
    if (!this.sfxEnabled) return;
    for (let i = 0; i < 3; i++) {
      this.playTone(980, 0.11, 'square', 0.075, i * 0.18, 720);
    }
  }

  public crash() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.24, 0.19, 0, 620);
    this.playTone(120, 0.2, 'sawtooth', 0.1, 0, 36);
  }

  public cardDeal() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.035, 0.06, 0, 2600);
    this.playTone(540, 0.03, 'triangle', 0.04);
  }

  public contractDone() {
    if (!this.sfxEnabled) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.28 : 0.07, 'square', 0.07, idx * 0.07);
    });
  }

  public pressStamp() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.11, 0.14, 0, 520);
    this.playTone(115, 0.09, 'square', 0.08, 0, 55);
  }

  public sonarPing() {
    if (!this.sfxEnabled) return;
    this.playTone(1046, 0.14, 'triangle', 0.055, 0, 1020);
  }

  public chipClink() {
    if (!this.sfxEnabled) return;
    this.playTone(1760, 0.03, 'triangle', 0.05, 0);
    this.playTone(2093, 0.04, 'triangle', 0.04, 0.03);
  }

  public heartbeat() {
    if (!this.sfxEnabled) return;
    this.playTone(68, 0.08, 'triangle', 0.09, 0, 44);
    this.playTone(62, 0.07, 'triangle', 0.06, 0.12, 40);
  }

  public sniperShot() {
    if (!this.sfxEnabled) return;
    this.playNoise(0.28, 0.24, 0, 2800);
    this.playTone(320, 0.18, 'sawtooth', 0.11, 0, 38);
  }

  public powerDown() {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.26, 'sawtooth', 0.07, 0, 62);
  }

  // --- 3-stimmige 1920er-Chicago-Noir SID-Chiptune (c-Moll) ---
  public startTheme() {
    if (this.musicTimer !== null) return;
    this.ensureContext();
    // Bassline in c-Moll (16 Steps)
    const bass = [
      130.8, 0, 130.8, 155.6, 174.6, 0, 164.8, 155.6,
      130.8, 0, 116.5, 130.8, 98.0, 0, 123.5, 110.0,
    ];
    // Lead-Melodie (düsterer Mafia-Vibe, 32 Steps)
    const lead = [
      261.6, 0, 311.1, 0, 392.0, 0, 369.9, 392.0,
      349.2, 0, 311.1, 0, 293.7, 0, 0, 0,
      261.6, 0, 311.1, 349.2, 392.0, 0, 466.2, 0,
      415.3, 392.0, 349.2, 311.1, 293.7, 0, 246.9, 0,
    ];
    // Typisches C64 SID-Arpeggio
    const arp = [523.3, 622.3, 784.0, 622.3];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;

      const s = this.step;
      const b = bass[s % bass.length];
      if (b > 0) {
        this.playMusicTone(b, 0.15, 'triangle', 0.05);
      }
      const l = lead[s % lead.length];
      if (l > 0) {
        this.playMusicTone(l, 0.17, 'square', 0.025);
      }
      if (s % 2 === 0) {
        const a = arp[(s / 2) % arp.length];
        this.playMusicTone(a, 0.055, 'sawtooth', 0.012);
      }
      this.step = (this.step + 1) % 32;
    }, 185);
  }

  private playMusicTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  public stopTheme() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const sidAudio = new SidAudioEngine();
