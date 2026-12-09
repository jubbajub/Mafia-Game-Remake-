// Szenenadaptive C64 MOS 6581 SID-Musik-, Ambient- & 8-Bit-SFX-Engine (MAFIA 1986)
// 100% Web Audio API: 4-Kanal Lookahead-Sequencer mit Swing, Crossfade, Auto-Ducking & Prozedural-Atmosphäre

import {
  type AmbientKind,
  type DrumHit,
  type MusicSceneId,
  type SidTrackDef,
  SID_TRACKS,
  midiToHz,
} from './sidTracks';

export type { AmbientKind, MusicSceneId, SidTrackDef };
export { SID_TRACKS };

export interface AudioSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  ambientEnabled: boolean;
  classicMode: boolean;
  sfxVolume: number;
  musicVolume: number;
  ambientVolume: number;
}

const AUDIO_STORAGE_KEY = 'c64_mafia_1986_audio_v2';
const LEGACY_AUDIO_STORAGE_KEY = 'c64_mafia_1986_audio_v1';

// Exakte Original-Partitur aus MAFIA 1986 v1.0 (3 Stimmen, c-Moll, 185ms-Takt)
const CLASSIC_V1_BASS = [
  130.8, 0, 130.8, 155.6, 174.6, 0, 164.8, 155.6,
  130.8, 0, 116.5, 130.8, 98.0, 0, 123.5, 110.0,
];
const CLASSIC_V1_LEAD = [
  261.6, 0, 311.1, 0, 392.0, 0, 369.9, 392.0,
  349.2, 0, 311.1, 0, 293.7, 0, 0, 0,
  261.6, 0, 311.1, 349.2, 392.0, 0, 466.2, 0,
  415.3, 392.0, 349.2, 311.1, 293.7, 0, 246.9, 0,
];
const CLASSIC_V1_ARP = [523.3, 622.3, 784.0, 622.3];

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  ambientEnabled: false,
  classicMode: false,
  sfxVolume: 0.8,
  musicVolume: 0.55,
  ambientVolume: 0.45,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
}

function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_AUDIO_SETTINGS.musicEnabled,
        ambientEnabled: typeof parsed.ambientEnabled === 'boolean' ? parsed.ambientEnabled : DEFAULT_AUDIO_SETTINGS.ambientEnabled,
        classicMode: typeof parsed.classicMode === 'boolean' ? parsed.classicMode : DEFAULT_AUDIO_SETTINGS.classicMode,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : DEFAULT_AUDIO_SETTINGS.sfxVolume,
        musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : DEFAULT_AUDIO_SETTINGS.musicVolume,
        ambientVolume: typeof parsed.ambientVolume === 'number' ? clamp01(parsed.ambientVolume) : DEFAULT_AUDIO_SETTINGS.ambientVolume,
      };
    }
    const legacyRaw = window.localStorage.getItem(LEGACY_AUDIO_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<AudioSettings>;
      return {
        sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_AUDIO_SETTINGS.musicEnabled,
        ambientEnabled: false,
        classicMode: false,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : DEFAULT_AUDIO_SETTINGS.sfxVolume,
        musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : DEFAULT_AUDIO_SETTINGS.musicVolume,
        ambientVolume: typeof parsed.ambientVolume === 'number' ? clamp01(parsed.ambientVolume) : DEFAULT_AUDIO_SETTINGS.ambientVolume,
      };
    }
    return { ...DEFAULT_AUDIO_SETTINGS };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function saveAudioSettings(settings: AudioSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Speicher voll oder blockiert
  }
}

interface ActiveAmbientRig {
  kind: AmbientKind;
  gainNode: GainNode;
  nodes: AudioNode[];
  sources: Array<AudioBufferSourceNode | OscillatorNode>;
  detailTimer: number | null;
}

class SidAudioEngine {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = loadAudioSettings();

  // Master-Bus & Sub-Mixer
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private classicSfxGain: GainNode | null = null;
  private classicMusicGain: GainNode | null = null;
  private musicVolumeGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private musicCrossfadeGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicEchoSend: GainNode | null = null;
  private ambientBus: GainNode | null = null;

  // Wiederverwendbare Rausch-Puffer (kein GC-Overhead pro Note)
  private lfsrNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  // Lookahead-Sequencer-Zustand
  private currentSceneId: MusicSceneId = 'title';
  private pendingSceneId: MusicSceneId | null = null;
  private currentAmbientKind: AmbientKind = 'rain';
  private schedulerTimer: number | null = null;
  private classicTimer: number | null = null;
  private classicStep = 0;
  private crossfadeTimeout: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private isHidden = false;
  private visibilityBound = false;

  // Aktives Ambient-Rig
  private ambientRig: ActiveAmbientRig | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.setupAudioGraph(this.ctx);
      this.bindVisibilityHandler();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.syncPlaybackState();
        })
        .catch(() => {});
    }

    return this.ctx;
  }

  private setupAudioGraph(ctx: AudioContext) {
    // Master-Limiter/Kompressor für warmen, konsistenten Pegel
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.16;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.isHidden ? 0.0001 : 0.92;
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // SFX-Bus
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    sfxBus.connect(compressor);

    // Musik-Bus: Crossfade -> Warmth-Filter (+ Slapback-Echo) -> Ducking -> Volume -> Compressor
    const musicCrossfadeGain = ctx.createGain();
    musicCrossfadeGain.gain.value = 1;

    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    const track = SID_TRACKS[this.currentSceneId];
    musicFilter.frequency.value = track.filterCutoff;
    musicFilter.Q.value = track.filterQ;

    const musicDuckGain = ctx.createGain();
    musicDuckGain.gain.value = 1;

    const musicVolumeGain = ctx.createGain();
    musicVolumeGain.gain.value = this.settings.musicEnabled
      ? this.settings.musicVolume * 0.42
      : 0;

    // Subtiles Noir-Slapback-Echo (gibt den 8-Bit-Stimmen cineastische Tiefe)
    const musicEchoSend = ctx.createGain();
    musicEchoSend.gain.value = track.echoSend;

    const echoDelay = ctx.createDelay(0.6);
    echoDelay.delayTime.value = 0.235;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1650;

    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.22;

    musicCrossfadeGain.connect(musicFilter);
    musicFilter.connect(musicDuckGain);

    musicFilter.connect(musicEchoSend);
    musicEchoSend.connect(echoDelay);
    echoDelay.connect(echoFilter);
    echoFilter.connect(echoFeedback);
    echoFeedback.connect(echoDelay);
    echoFilter.connect(musicDuckGain);

    musicDuckGain.connect(musicVolumeGain);
    musicVolumeGain.connect(compressor);

    // Ambient-Bus
    const ambientBus = ctx.createGain();
    ambientBus.gain.value =
      !this.settings.classicMode && this.settings.ambientEnabled
        ? this.settings.ambientVolume * 0.36
        : 0;
    ambientBus.connect(compressor);

    // Rohe, ungefilterte Klassik-v1.0-Busse (direkt an masterGain ohne Kompressor/Filter/Echo)
    const classicSfxGain = ctx.createGain();
    classicSfxGain.gain.value = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    classicSfxGain.connect(masterGain);

    const classicMusicGain = ctx.createGain();
    classicMusicGain.gain.value =
      this.settings.classicMode && this.settings.musicEnabled
        ? this.settings.musicVolume * 1.15
        : 0;
    classicMusicGain.connect(masterGain);

    this.compressor = compressor;
    this.masterGain = masterGain;
    this.sfxBus = sfxBus;
    this.classicSfxGain = classicSfxGain;
    this.classicMusicGain = classicMusicGain;
    this.musicCrossfadeGain = musicCrossfadeGain;
    this.musicFilter = musicFilter;
    this.musicDuckGain = musicDuckGain;
    this.musicVolumeGain = musicVolumeGain;
    this.musicEchoSend = musicEchoSend;
    this.ambientBus = ambientBus;

    this.buildNoiseBuffers(ctx);
  }

  private buildNoiseBuffers(ctx: AudioContext) {
    // 1. 8-Bit gestuftes LFSR-Rauschen (1 Sekunde) für Drums & SFX
    const lfsrLen = Math.floor(ctx.sampleRate * 1.0);
    const lfsrBuf = ctx.createBuffer(1, lfsrLen, ctx.sampleRate);
    const lfsrData = lfsrBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < lfsrLen; i++) {
      if (i % 3 === 0) {
        last = Math.random() * 2 - 1;
      }
      lfsrData[i] = last;
    }
    this.lfsrNoiseBuffer = lfsrBuf;

    // 2. Warmes, nahtlos loopbares Pink/Brown-Rauschen (4 Sekunden) für Regen, Wind, Hafen & Raumklang
    const ambLen = Math.floor(ctx.sampleRate * 4.0);
    const ambBuf = ctx.createBuffer(1, ambLen, ctx.sampleRate);
    const ambData = ambBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < ambLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      b3 = 0.85 * b3 + white * 0.06;
      ambData[i] = (b0 + b1 + b2 + b3 + white * 0.08) * 1.8;
    }
    // Sanfter Loop-Crossfade am Ende des Buffers gegen Klicks
    const fadeSamples = Math.floor(ctx.sampleRate * 0.06);
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      ambData[ambLen - fadeSamples + i] =
        ambData[ambLen - fadeSamples + i] * (1 - t) + ambData[i] * t;
    }
    this.brownNoiseBuffer = ambBuf;
  }

  private bindVisibilityHandler() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      this.isHidden = document.hidden;
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(
        this.isHidden ? 0.0001 : 0.92,
        now + 0.25
      );
      if (!this.isHidden && this.settings.musicEnabled) {
        this.nextNoteTime = this.ctx.currentTime + 0.08;
      }
    });
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.syncPlaybackState();
    }
  }

  private syncPlaybackState() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.settings.classicMode) {
      this.stopSequencer();
      this.stopAmbient();
      if (this.settings.musicEnabled) {
        this.startClassicTheme();
      } else {
        this.stopClassicTheme();
      }
      return;
    }

    this.stopClassicTheme();
    if (this.settings.musicEnabled) {
      this.startSequencer();
    } else {
      this.stopSequencer();
    }
    if (this.settings.ambientEnabled && this.currentAmbientKind !== 'none') {
      if (!this.ambientRig || this.ambientRig.kind !== this.currentAmbientKind) {
        this.transitionAmbient(this.currentAmbientKind);
      }
    } else {
      this.stopAmbient();
    }
  }

  // --- Einstellungen & Mixer-API ---

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public getCurrentScene(): SidTrackDef {
    return SID_TRACKS[this.pendingSceneId ?? this.currentSceneId];
  }

  public isSfxEnabled() {
    return this.settings.sfxEnabled;
  }

  public isMusicEnabled() {
    return this.settings.musicEnabled;
  }

  public isAmbientEnabled() {
    return this.settings.ambientEnabled;
  }

  public isClassicMode() {
    return this.settings.classicMode;
  }

  public setSfxEnabled(enabled: boolean) {
    this.settings.sfxEnabled = enabled;
    saveAudioSettings(this.settings);
    this.updateBusGains();
  }

  public setMusicEnabled(enabled: boolean) {
    this.settings.musicEnabled = enabled;
    saveAudioSettings(this.settings);
    this.ensureContext();
    this.updateBusGains();
    if (this.settings.classicMode) {
      if (enabled) {
        this.startClassicTheme();
      } else {
        this.stopClassicTheme();
      }
      return;
    }
    if (enabled) {
      this.startSequencer();
    } else {
      this.stopSequencer();
    }
  }

  public setAmbientEnabled(enabled: boolean) {
    this.settings.ambientEnabled = enabled;
    saveAudioSettings(this.settings);
    this.ensureContext();
    this.updateBusGains();
    if (!this.settings.classicMode && enabled && this.currentAmbientKind !== 'none') {
      this.transitionAmbient(this.currentAmbientKind);
    } else {
      this.stopAmbient();
    }
  }

  public setClassicMode(enabled: boolean) {
    this.settings.classicMode = enabled;
    saveAudioSettings(this.settings);
    this.ensureContext();
    this.updateBusGains();
    this.syncPlaybackState();
  }

  public setSfxVolume(vol: number) {
    this.settings.sfxVolume = clamp01(vol);
    saveAudioSettings(this.settings);
    this.updateBusGains();
  }

  public setMusicVolume(vol: number) {
    this.settings.musicVolume = clamp01(vol);
    saveAudioSettings(this.settings);
    this.updateBusGains();
  }

  public setAmbientVolume(vol: number) {
    this.settings.ambientVolume = clamp01(vol);
    saveAudioSettings(this.settings);
    this.updateBusGains();
  }

  private updateBusGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sfxVal = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
    if (this.sfxBus) {
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setTargetAtTime(sfxVal, now, 0.03);
    }
    if (this.classicSfxGain) {
      this.classicSfxGain.gain.cancelScheduledValues(now);
      this.classicSfxGain.gain.setTargetAtTime(sfxVal, now, 0.03);
    }
    if (this.musicVolumeGain) {
      this.musicVolumeGain.gain.cancelScheduledValues(now);
      this.musicVolumeGain.gain.setTargetAtTime(
        !this.settings.classicMode && this.settings.musicEnabled
          ? this.settings.musicVolume * 0.42
          : 0,
        now,
        0.04
      );
    }
    if (this.classicMusicGain) {
      this.classicMusicGain.gain.cancelScheduledValues(now);
      this.classicMusicGain.gain.setTargetAtTime(
        this.settings.classicMode && this.settings.musicEnabled
          ? this.settings.musicVolume * 1.15
          : 0,
        now,
        0.04
      );
    }
    if (this.ambientBus) {
      this.ambientBus.gain.cancelScheduledValues(now);
      this.ambientBus.gain.setTargetAtTime(
        !this.settings.classicMode && this.settings.ambientEnabled
          ? this.settings.ambientVolume * 0.36
          : 0,
        now,
        0.06
      );
    }
  }

  // --- Szenen-Steuerung mit weichem Crossfade ---

  public setScene(sceneId: MusicSceneId, ambientOverride?: AmbientKind) {
    const track = SID_TRACKS[sceneId];
    const targetAmbient = ambientOverride ?? track.defaultAmbient;
    const effectiveCurrent = this.pendingSceneId ?? this.currentSceneId;

    const sceneChanged = effectiveCurrent !== sceneId;
    const ambientChanged = this.currentAmbientKind !== targetAmbient;

    this.currentAmbientKind = targetAmbient;

    if (
      ambientChanged &&
      !this.settings.classicMode &&
      this.ctx &&
      this.ctx.state === 'running'
    ) {
      if (this.settings.ambientEnabled && targetAmbient !== 'none') {
        this.transitionAmbient(targetAmbient);
      } else {
        this.stopAmbient();
      }
    }

    if (!sceneChanged) return;

    // Wenn Klassik-Modus aktiv ist oder Audio noch nicht läuft, direkt still im Hintergrund merken
    if (
      this.settings.classicMode ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      !this.settings.musicEnabled ||
      !this.musicCrossfadeGain
    ) {
      this.currentSceneId = sceneId;
      this.pendingSceneId = null;
      this.step = 0;
      this.applyTrackFilterAndEcho(track, 0.05);
      return;
    }

    // Weicher 650ms Crossfade: 260ms ausblenden -> Partitur wechseln -> 390ms einblenden
    this.pendingSceneId = sceneId;
    if (this.crossfadeTimeout !== null) {
      window.clearTimeout(this.crossfadeTimeout);
      this.crossfadeTimeout = null;
    }

    const now = this.ctx.currentTime;
    const cf = this.musicCrossfadeGain.gain;
    cf.cancelScheduledValues(now);
    cf.setValueAtTime(Math.max(0.001, cf.value), now);
    cf.linearRampToValueAtTime(0.001, now + 0.26);

    this.crossfadeTimeout = window.setTimeout(() => {
      this.crossfadeTimeout = null;
      const target = this.pendingSceneId;
      if (!target) return;
      this.currentSceneId = target;
      this.pendingSceneId = null;
      this.step = 0;

      if (this.ctx && this.musicCrossfadeGain) {
        const t = this.ctx.currentTime;
        this.nextNoteTime = t + 0.04;
        this.applyTrackFilterAndEcho(SID_TRACKS[target], 0.12);
        const gainParam = this.musicCrossfadeGain.gain;
        gainParam.cancelScheduledValues(t);
        gainParam.setValueAtTime(0.001, t);
        gainParam.linearRampToValueAtTime(1.0, t + 0.39);
      }
    }, 270);
  }

  private applyTrackFilterAndEcho(track: SidTrackDef, rampSec: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicFilter) {
      this.musicFilter.frequency.cancelScheduledValues(now);
      this.musicFilter.frequency.setTargetAtTime(track.filterCutoff, now, rampSec);
      this.musicFilter.Q.cancelScheduledValues(now);
      this.musicFilter.Q.setTargetAtTime(track.filterQ, now, rampSec);
    }
    if (this.musicEchoSend) {
      this.musicEchoSend.gain.cancelScheduledValues(now);
      this.musicEchoSend.gain.setTargetAtTime(track.echoSend, now, rampSec);
    }
  }

  // --- Auto-Ducking bei lauten Soundeffekten (nur im modernen Modus) ---

  private duckMusic(targetFactor = 0.58, holdSec = 0.28) {
    if (
      this.settings.classicMode ||
      !this.ctx ||
      !this.musicDuckGain ||
      !this.settings.musicEnabled
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const g = this.musicDuckGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(targetFactor, now + 0.03);
    g.linearRampToValueAtTime(1.0, now + holdSec + 0.32);
  }

  // --- Original MAFIA 1986 v1.0 3-Stimmen SID-Chiptune (c-Moll, roh & ungefiltert) ---

  private startClassicTheme() {
    if (this.classicTimer !== null) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    this.classicStep = 0;
    this.classicTimer = window.setInterval(() => {
      if (!this.settings.classicMode || !this.settings.musicEnabled || this.isHidden) return;
      if (!this.ctx || this.ctx.state !== 'running' || !this.classicMusicGain) return;

      const s = this.classicStep;
      const b = CLASSIC_V1_BASS[s % CLASSIC_V1_BASS.length];
      if (b > 0) {
        this.playClassicTone(b, 0.15, 'triangle', 0.05);
      }
      const l = CLASSIC_V1_LEAD[s % CLASSIC_V1_LEAD.length];
      if (l > 0) {
        this.playClassicTone(l, 0.17, 'square', 0.025);
      }
      if (s % 2 === 0) {
        const a = CLASSIC_V1_ARP[(s / 2) % CLASSIC_V1_ARP.length];
        this.playClassicTone(a, 0.055, 'sawtooth', 0.012);
      }
      this.classicStep = (this.classicStep + 1) % 32;
    }, 185);
  }

  private playClassicTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    if (!this.ctx || !this.classicMusicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.classicMusicGain);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private stopClassicTheme() {
    if (this.classicTimer !== null) {
      window.clearInterval(this.classicTimer);
      this.classicTimer = null;
    }
  }

  // --- 4-Kanal Lookahead SID-Sequencer ---

  public startTheme() {
    this.ensureContext();
    if (this.settings.classicMode) {
      this.startClassicTheme();
    } else {
      this.startSequencer();
    }
  }

  public stopTheme() {
    this.stopSequencer();
    this.stopClassicTheme();
  }

  private startSequencer() {
    if (this.schedulerTimer !== null) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    this.nextNoteTime = ctx.currentTime + 0.05;
    this.applyTrackFilterAndEcho(SID_TRACKS[this.currentSceneId], 0.08);

    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  private stopSequencer() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleAhead() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.settings.musicEnabled || this.isHidden) {
      return;
    }

    const lookahead = 0.13;
    // Sicherheits-Reset, falls der Tab länger pausiert war
    if (this.nextNoteTime < ctx.currentTime - 0.3) {
      this.nextNoteTime = ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < ctx.currentTime + lookahead) {
      const track = SID_TRACKS[this.currentSceneId];
      const baseStepDur = 60 / track.bpm / 4; // 16tel-Note
      const isEven = this.step % 2 === 0;
      const stepDur = isEven
        ? baseStepDur * (track.swing * 2)
        : baseStepDur * ((1 - track.swing) * 2);

      this.scheduleStep(track, this.step, this.nextNoteTime, stepDur);

      this.nextNoteTime += stepDur;
      this.step = (this.step + 1) % Math.max(track.bass.length, track.lead.length);
    }
  }

  private scheduleStep(
    track: SidTrackDef,
    stepIndex: number,
    time: number,
    stepDur: number
  ) {
    if (!this.ctx || !this.musicCrossfadeGain) return;

    // 1. BASS-KANAL (Voice 2)
    const bassMidi = track.bass[stepIndex % track.bass.length];
    if (bassMidi > 0) {
      const holdSteps = this.countRestAfter(track.bass, stepIndex, 3);
      const dur = Math.min(stepDur * (holdSteps + 0.85), 0.72);
      this.triggerSidVoice(
        midiToHz(bassMidi),
        time,
        dur,
        track.bassWave,
        track.bassGain,
        0.008,
        0,
        true
      );
    }

    // 2. LEAD-KANAL (Voice 1) mit Vibrato & musikalischer Phrasierung
    const leadMidi = track.lead[stepIndex % track.lead.length];
    if (leadMidi > 0) {
      const holdSteps = this.countRestAfter(track.lead, stepIndex, 5);
      const dur = Math.min(stepDur * (holdSteps + 0.9), 1.15);
      this.triggerSidVoice(
        midiToHz(leadMidi),
        time,
        dur,
        track.leadWave,
        track.leadGain,
        0.015,
        track.vibratoHz,
        false
      );
    }

    // 3. C64 ARPEGGIO-KANAL (Voice 3)
    if (track.arpRate > 0 && stepIndex % track.arpRate === 0 && track.chords.length > 0) {
      const chordIdx = Math.floor(stepIndex / 8) % track.chords.length;
      const chord = track.chords[chordIdx];
      if (chord && chord.length > 0) {
        const arpPos = Math.floor(stepIndex / track.arpRate) % chord.length;
        const arpMidi = chord[arpPos];
        if (arpMidi > 0) {
          this.triggerSidVoice(
            midiToHz(arpMidi),
            time,
            stepDur * (track.arpRate === 1 ? 0.8 : 1.15),
            track.arpWave,
            track.arpGain,
            0.006,
            0,
            false
          );
        }
      }
    }

    // 4. 8-BIT DRUM-KANAL (Voice 4)
    if (track.drums.length > 0 && track.drumGain > 0) {
      const hit = track.drums[stepIndex % track.drums.length];
      if (hit) {
        this.triggerDrum(hit, time, track.drumGain);
      }
    }
  }

  private countRestAfter(pattern: readonly number[], index: number, maxExtra: number): number {
    let extra = 0;
    const len = pattern.length;
    for (let i = 1; i <= maxExtra; i++) {
      if (pattern[(index + i) % len] === 0) {
        extra++;
      } else {
        break;
      }
    }
    return extra;
  }

  private triggerSidVoice(
    freq: number,
    time: number,
    duration: number,
    wave: OscillatorType,
    volume: number,
    attack: number,
    vibratoHz: number,
    addSubWarmth: boolean
  ) {
    if (!this.ctx || !this.musicCrossfadeGain || freq <= 0) return;

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);

    // Dezenter Vibrato für ausdrucksstarken 1920er Noir-Lead
    let lfo: OscillatorNode | null = null;
    if (vibratoHz > 0 && duration > 0.22) {
      lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(vibratoHz, time);
      lfoGain.gain.setValueAtTime(0, time);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.007, time + 0.14);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(time);
      lfo.stop(time + duration + 0.04);
    }

    // Sanfte ADSR-Hüllkurve
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + attack);
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, volume * 0.55),
      time + Math.max(attack + 0.02, duration * 0.55)
    );
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(env);
    env.connect(this.musicCrossfadeGain);
    osc.start(time);
    osc.stop(time + duration + 0.03);

    // Optionaler warmer Sub-Bass für voluminösen Kontrabass-Klang
    if (addSubWarmth && wave === 'triangle' && freq > 75) {
      const sub = this.ctx.createOscillator();
      const subEnv = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq * 0.5, time);
      subEnv.gain.setValueAtTime(0.0001, time);
      subEnv.gain.linearRampToValueAtTime(volume * 0.38, time + 0.01);
      subEnv.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.9);
      sub.connect(subEnv);
      subEnv.connect(this.musicCrossfadeGain);
      sub.start(time);
      sub.stop(time + duration + 0.02);
    }
  }

  private triggerDrum(hit: DrumHit, time: number, level: number) {
    if (!this.ctx || !this.musicCrossfadeGain || !hit) return;

    if (hit === 'K') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, time);
      osc.frequency.exponentialRampToValueAtTime(40, time + 0.11);
      gain.gain.setValueAtTime(level * 0.95, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
      osc.connect(gain);
      gain.connect(this.musicCrossfadeGain);
      osc.start(time);
      osc.stop(time + 0.15);
      return;
    }

    if (hit === 'B') {
      // Sniper-Herzschlag (dunkler Doppelschlag)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, time);
      osc.frequency.exponentialRampToValueAtTime(34, time + 0.16);
      gain.gain.setValueAtTime(level * 1.1, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
      osc.connect(gain);
      gain.connect(this.musicCrossfadeGain);
      osc.start(time);
      osc.stop(time + 0.2);
      return;
    }

    if (hit === 'T') {
      // Gerichtssaal-Pauke / tiefe Tom
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(102, time);
      osc.frequency.exponentialRampToValueAtTime(52, time + 0.26);
      gain.gain.setValueAtTime(level * 0.9, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.29);
      osc.connect(gain);
      gain.connect(this.musicCrossfadeGain);
      osc.start(time);
      osc.stop(time + 0.31);
      return;
    }

    if (hit === 'R') {
      // Jazz-Rimshot / Besen-Akzent
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(460, time);
      osc.frequency.exponentialRampToValueAtTime(210, time + 0.03);
      gain.gain.setValueAtTime(level * 0.45, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
      osc.connect(gain);
      gain.connect(this.musicCrossfadeGain);
      osc.start(time);
      osc.stop(time + 0.05);
      this.triggerNoiseBurst(time, 0.035, 2200, 'bandpass', level * 0.32);
      return;
    }

    if (hit === 'S') {
      // 8-Bit Snare (Rauschen + kurzer Body)
      this.triggerNoiseBurst(time, 0.11, 1850, 'bandpass', level * 0.55);
      const body = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(195, time);
      body.frequency.exponentialRampToValueAtTime(105, time + 0.06);
      gain.gain.setValueAtTime(level * 0.35, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
      body.connect(gain);
      gain.connect(this.musicCrossfadeGain);
      body.start(time);
      body.stop(time + 0.09);
      return;
    }

    if (hit === 'H') {
      // Geschlossene Hi-Hat / Jazz-Besen
      this.triggerNoiseBurst(time, 0.03, 6200, 'highpass', level * 0.26);
      return;
    }

    if (hit === 'O') {
      // Offene Hi-Hat / Swish
      this.triggerNoiseBurst(time, 0.13, 5000, 'highpass', level * 0.28);
    }
  }

  private triggerNoiseBurst(
    time: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    volume: number
  ) {
    if (!this.ctx || !this.musicCrossfadeGain || !this.lfsrNoiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.lfsrNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicCrossfadeGain);
    src.start(time, Math.random() * 0.4, duration + 0.02);
  }

  // --- Prozedurale Umgebungs-Atmosphäre (Regen, Wind, Kneipe, Hafen, Casino, Drone) ---

  private transitionAmbient(kind: AmbientKind) {
    if (!this.ctx || !this.ambientBus || !this.brownNoiseBuffer) return;
    if (this.ambientRig?.kind === kind) return;

    this.stopAmbient();
    if (kind === 'none') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const rigGain = ctx.createGain();
    rigGain.gain.setValueAtTime(0.0001, now);
    rigGain.gain.linearRampToValueAtTime(1.0, now + 0.75);
    rigGain.connect(this.ambientBus);

    const nodes: AudioNode[] = [rigGain];
    const sources: Array<AudioBufferSourceNode | OscillatorNode> = [];
    let detailTimer: number | null = null;

    const makeLoopNoise = (
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      vol: number,
      lfoHz?: number,
      lfoDepthHz?: number
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = this.brownNoiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;

      const g = ctx.createGain();
      g.gain.value = vol;

      src.connect(filter);
      filter.connect(g);
      g.connect(rigGain);
      src.start(now);

      sources.push(src);
      nodes.push(filter, g);

      if (lfoHz && lfoDepthHz) {
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = lfoHz;
        lfoG.gain.value = lfoDepthHz;
        lfo.connect(lfoG);
        lfoG.connect(filter.frequency);
        lfo.start(now);
        sources.push(lfo);
        nodes.push(lfoG);
      }
      return { filter, gain: g };
    };

    const makeDrone = (freq: number, wave: OscillatorType, vol: number, cutoff = 260) => {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = cutoff;
      const g = ctx.createGain();
      g.gain.value = vol;
      osc.connect(filt);
      filt.connect(g);
      g.connect(rigGain);
      osc.start(now);
      sources.push(osc);
      nodes.push(filt, g);
    };

    switch (kind) {
      case 'rain':
        // Sanfter Chicago-Nachtregen + tiefer Stadthintergrund
        makeLoopNoise('bandpass', 1250, 0.7, 0.42, 0.08, 220);
        makeLoopNoise('lowpass', 280, 0.6, 0.25);
        break;

      case 'city_heat':
        // Angespannter Nachtwind + gedämpftes Stadtgrollen + seltener ferner Funk-/Sirenen-Hauch
        makeLoopNoise('bandpass', 680, 1.4, 0.34, 0.14, 240);
        makeDrone(55, 'triangle', 0.16, 160);
        detailTimer = window.setInterval(() => {
          if (this.isHidden || !this.settings.ambientEnabled || !this.ctx) return;
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const f = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, t);
          osc.frequency.linearRampToValueAtTime(690, t + 0.65);
          osc.frequency.linearRampToValueAtTime(520, t + 1.3);
          f.type = 'lowpass';
          f.frequency.value = 820;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.045, t + 0.3);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
          osc.connect(f);
          f.connect(g);
          g.connect(rigGain);
          osc.start(t);
          osc.stop(t + 1.4);
        }, 12500);
        break;

      case 'speakeasy':
        // Warmer Flüsterkneipen-Raumklang + gelegentliches leises Gläserklingen
        makeLoopNoise('bandpass', 360, 1.1, 0.38, 0.22, 95);
        makeLoopNoise('bandpass', 760, 1.8, 0.18, 0.31, 140);
        detailTimer = window.setInterval(() => {
          if (this.isHidden || !this.settings.ambientEnabled || !this.ctx) return;
          if (Math.random() > 0.65) return;
          const t = this.ctx.currentTime;
          const base = 2400 + Math.random() * 900;
          [0, 0.055].forEach((offset, idx) => {
            if (!this.ctx) return;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * (idx === 0 ? 1 : 1.19), t + offset);
            g.gain.setValueAtTime(0.0001, t + offset);
            g.gain.linearRampToValueAtTime(0.028, t + offset + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.14);
            osc.connect(g);
            g.connect(rigGain);
            osc.start(t + offset);
            osc.stop(t + offset + 0.16);
          });
        }, 4200);
        break;

      case 'harbor':
        // Rhythmische Lake-Michigan-Wellen + tiefer Hafen-Nebel
        makeLoopNoise('lowpass', 420, 0.9, 0.48, 0.13, 240);
        makeDrone(65.4, 'sine', 0.13, 180);
        break;

      case 'casino':
        // Gediegenes Spielsalon-Gemurmel + gelegentliches leises Chip-Klickern
        makeLoopNoise('bandpass', 540, 1.2, 0.3, 0.19, 120);
        makeLoopNoise('bandpass', 1150, 1.6, 0.15, 0.27, 180);
        detailTimer = window.setInterval(() => {
          if (this.isHidden || !this.settings.ambientEnabled || !this.ctx) return;
          if (Math.random() > 0.6) return;
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(2100 + Math.random() * 700, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.024, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          osc.connect(g);
          g.connect(rigGain);
          osc.start(t);
          osc.stop(t + 0.06);
        }, 3200);
        break;

      case 'underworld':
        // Subterranes Hinterzimmer- / U-Bahn-Brummen
        makeDrone(55, 'sawtooth', 0.14, 150);
        makeDrone(82.4, 'triangle', 0.11, 180);
        makeLoopNoise('lowpass', 220, 0.8, 0.28, 0.09, 60);
        break;

      case 'hall':
        // Ruhige, gediegene Marmorhallen-Raumluft
        makeLoopNoise('lowpass', 360, 0.7, 0.22, 0.06, 55);
        break;

      case 'stealth':
        // Hochgespannter, leicht schwebender Tresor-/Schacht-Drone
        makeDrone(69.3, 'triangle', 0.18, 175);
        makeDrone(70.1, 'sine', 0.14, 175);
        makeLoopNoise('bandpass', 920, 2.2, 0.16, 0.11, 180);
        break;

      case 'wind':
        // Kalter Höhenwind auf dem Rathaus-Dach
        makeLoopNoise('bandpass', 560, 3.2, 0.38, 0.16, 260);
        makeLoopNoise('lowpass', 240, 0.7, 0.24);
        break;
    }

    this.ambientRig = {
      kind,
      gainNode: rigGain,
      nodes,
      sources,
      detailTimer,
    };
  }

  private stopAmbient() {
    const rig = this.ambientRig;
    if (!rig) return;
    this.ambientRig = null;

    if (rig.detailTimer !== null) {
      window.clearInterval(rig.detailTimer);
    }

    const ctx = this.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      rig.gainNode.gain.cancelScheduledValues(now);
      rig.gainNode.gain.setValueAtTime(Math.max(0.0001, rig.gainNode.gain.value), now);
      rig.gainNode.gain.linearRampToValueAtTime(0.0001, now + 0.45);
      window.setTimeout(() => {
        rig.sources.forEach((s) => {
          try {
            s.stop();
          } catch {
            // bereits gestoppt
          }
        });
        rig.nodes.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // ignorieren
          }
        });
      }, 500);
    } else {
      rig.sources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignorieren
        }
      });
    }
  }

  // --- Interne SFX-Bausteine (Modern über sfxBus, Klassik v1.0 direkt & roh über classicSfxGain) ---

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    const targetBus = this.settings.classicMode ? this.classicSfxGain : this.sfxBus;
    if (!ctx || !targetBus) return;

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
    gain.connect(targetBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume = 0.12, delay = 0, filterFreq = 1400) {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    const targetBus = this.settings.classicMode ? this.classicSfxGain : this.sfxBus;
    if (!ctx || !targetBus) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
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
    gain.connect(targetBus);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // --- Authentische 8-Bit Soundeffekte (alle 26 bestehenden Effekte erhalten) ---

  public keyClick() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(920, 0.035, 'square', 0.045);
  }

  public bootBeep() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(440, 0.06, 'square', 0.06, 0);
    this.playTone(660, 0.08, 'square', 0.06, 0.07);
    this.playTone(880, 0.12, 'square', 0.05, 0.16);
  }

  public stepMove(hasCar: boolean) {
    if (!this.settings.sfxEnabled) return;
    if (hasCar) {
      this.playTone(110, 0.06, 'sawtooth', 0.05, 0, 165);
    } else {
      this.playTone(220, 0.03, 'triangle', 0.06, 0, 140);
    }
  }

  public enterBuilding() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(330, 0.06, 'square', 0.05, 0);
    this.playTone(494, 0.09, 'square', 0.05, 0.06);
  }

  public cash() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(988, 0.07, 'square', 0.07, 0);
    this.playTone(1319, 0.16, 'square', 0.07, 0.065);
  }

  public error() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(180, 0.11, 'sawtooth', 0.07, 0);
    this.playTone(130, 0.16, 'sawtooth', 0.07, 0.11);
  }

  public gunshot(rapid = false) {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.55, rapid ? 0.35 : 0.22);
    if (rapid) {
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
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.45, 0.45);
    this.playNoise(0.42, 0.22, 0, 900);
    this.playTone(95, 0.35, 'sawtooth', 0.12, 0, 28);
  }

  public hit() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(150, 0.09, 'sawtooth', 0.09, 0, 52);
    this.playNoise(0.06, 0.09, 0, 800);
  }

  public siren() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.55, 0.55);
    this.playTone(620, 0.18, 'square', 0.06, 0, 840);
    this.playTone(840, 0.18, 'square', 0.06, 0.18, 620);
    this.playTone(620, 0.18, 'square', 0.05, 0.36, 840);
  }

  public jailDoor() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.6, 0.28);
    this.playNoise(0.18, 0.18, 0, 650);
    this.playTone(110, 0.2, 'square', 0.09, 0.02, 42);
  }

  public rouletteTick() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(1150, 0.02, 'triangle', 0.04);
  }

  public fanfare() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.55, 0.5);
    const notes = [392, 494, 587, 784];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.28 : 0.09, 'square', 0.065, idx * 0.09);
    });
  }

  public rankUp() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.5, 0.65);
    const notes = [330, 392, 523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 5 ? 0.34 : 0.075, 'square', 0.07, idx * 0.075);
    });
  }

  public lossJingle() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.55, 0.5);
    const notes = [330, 311, 294, 247];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.32 : 0.11, 'sawtooth', 0.06, idx * 0.11);
    });
  }

  public lockClick() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(1480, 0.035, 'square', 0.065, 0, 980);
  }

  public safeOpen() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.6, 0.45);
    this.playNoise(0.14, 0.1, 0, 750);
    this.playTone(523, 0.08, 'square', 0.07, 0.09);
    this.playTone(659, 0.08, 'square', 0.07, 0.17);
    this.playTone(1046, 0.24, 'square', 0.08, 0.25);
  }

  public spark() {
    if (!this.settings.sfxEnabled) return;
    this.playNoise(0.08, 0.12, 0, 3200);
    this.playTone(760, 0.06, 'sawtooth', 0.06, 0.02, 1320);
  }

  public alarm() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.5, 0.55);
    for (let i = 0; i < 3; i++) {
      this.playTone(980, 0.11, 'square', 0.075, i * 0.18, 720);
    }
  }

  public crash() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.5, 0.35);
    this.playNoise(0.24, 0.19, 0, 620);
    this.playTone(120, 0.2, 'sawtooth', 0.1, 0, 36);
  }

  public cardDeal() {
    if (!this.settings.sfxEnabled) return;
    this.playNoise(0.035, 0.06, 0, 2600);
    this.playTone(540, 0.03, 'triangle', 0.04);
  }

  public contractDone() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.6, 0.45);
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.28 : 0.07, 'square', 0.07, idx * 0.07);
    });
  }

  public pressStamp() {
    if (!this.settings.sfxEnabled) return;
    this.playNoise(0.11, 0.14, 0, 520);
    this.playTone(115, 0.09, 'square', 0.08, 0, 55);
  }

  public sonarPing() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(1046, 0.14, 'triangle', 0.055, 0, 1020);
  }

  public chipClink() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(1760, 0.03, 'triangle', 0.05, 0);
    this.playTone(2093, 0.04, 'triangle', 0.04, 0.03);
  }

  public heartbeat() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(68, 0.08, 'triangle', 0.09, 0, 44);
    this.playTone(62, 0.07, 'triangle', 0.06, 0.12, 40);
  }

  public sniperShot() {
    if (!this.settings.sfxEnabled) return;
    this.duckMusic(0.4, 0.45);
    this.playNoise(0.28, 0.24, 0, 2800);
    this.playTone(320, 0.18, 'sawtooth', 0.11, 0, 38);
  }

  public powerDown() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(440, 0.26, 'sawtooth', 0.07, 0, 62);
  }
}

export const sidAudio = new SidAudioEngine();
