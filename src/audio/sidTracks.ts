// Szenen-Partituren für die 4-Kanal C64 MOS 6581 SID-Engine (MAFIA 1986)
// 13 musikalische Kompositionen (12 Szenen inkl. Sieg/Niederlage) + 6 Ambient-Profile

export type MusicSceneId =
  | 'title'
  | 'city_calm'
  | 'city_heat'
  | 'speakeasy'
  | 'casino'
  | 'underworld'
  | 'establishment'
  | 'stealth'
  | 'action'
  | 'sniper'
  | 'law'
  | 'victory'
  | 'defeat';

export type AmbientKind =
  | 'none'
  | 'rain'
  | 'city_heat'
  | 'speakeasy'
  | 'harbor'
  | 'casino'
  | 'underworld'
  | 'hall'
  | 'stealth'
  | 'wind';

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'R' | 'T' | 'B' | 0 | null;
// K = Kick, S = Snare, H = Closed Hi-Hat / Brush, O = Open Hat / Swish,
// R = Rimshot, T = Timpani / Low Tom, B = Heartbeat Thump

export interface SidTrackDef {
  id: MusicSceneId;
  title: string;
  mood: string;
  bpm: number;
  /** 0.50 = gerade 16tel, 0.58–0.64 = 1920er Jazz-Swing */
  swing: number;
  defaultAmbient: AmbientKind;
  /** Filter-Cutoff (Hz) für warmen SID-Charakter */
  filterCutoff: number;
  /** Filter-Resonanz (Q) */
  filterQ: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  leadGain: number;
  bassGain: number;
  arpGain: number;
  drumGain: number;
  /** Dezenter Vibrato-Hub in Hz für den Lead-Kanal */
  vibratoHz: number;
  /** Slapback-Raumecho-Anteil (0..0.35) */
  echoSend: number;
  /** Noten als MIDI-Werte (0 = Pause) — Länge 32 oder 64 Steps (16tel) */
  bass: readonly number[];
  lead: readonly number[];
  /** Arpeggio-Akkorde pro Takt (alle 8 Steps ein Akkord aus MIDI-Noten, leer = Pause) */
  chords: readonly (readonly number[])[];
  /** 16-Step oder 32-Step Drum-Pattern */
  drums: readonly DrumHit[];
  /** Wie schnell das Arpeggio schaltet: 1 = jeder Step, 2 = jeder 2. Step, 0 = aus */
  arpRate: 0 | 1 | 2;
}

// MIDI-Hilfskonstanten für saubere, fehlerfreie Komposition
const _ = 0;
const C2 = 36, Cs2 = 37, Db2 = 37, D2 = 38, Ds2 = 39, Eb2 = 39, E2 = 40, F2 = 41, Fs2 = 42, G2 = 43, Gs2 = 44, Ab2 = 44, A2 = 45, Bb2 = 46, B2 = 47;
const C3 = 48, Cs3 = 49, Db3 = 49, D3 = 50, Ds3 = 51, Eb3 = 51, E3 = 52, F3 = 53, Fs3 = 54, G3 = 55, Gs3 = 56, Ab3 = 56, A3 = 57, Bb3 = 58, B3 = 59;
const C4 = 60, Cs4 = 61, Db4 = 61, D4 = 62, Ds4 = 63, Eb4 = 63, E4 = 64, F4 = 65, Fs4 = 66, G4 = 67, Gs4 = 68, Ab4 = 68, A4 = 69, Bb4 = 70, B4 = 71;
const C5 = 72, Cs5 = 73, Db5 = 73, D5 = 74, Ds5 = 75, Eb5 = 75, E5 = 76, F5 = 77, Fs5 = 78, G5 = 79, Gs5 = 80, Ab5 = 80, A5 = 81, Bb5 = 82, B5 = 83;
const C6 = 84;

export function midiToHz(midi: number): number {
  if (midi <= 0) return 0;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const SID_TRACKS: Record<MusicSceneId, SidTrackDef> = {
  // 1. TITELBILDSCHIRM — Chicago 1925 Overtüre (c-Moll Noir-Klassiker)
  title: {
    id: 'title',
    title: 'Chicago 1925 Overtüre',
    mood: 'Noir-Overtüre',
    bpm: 90,
    swing: 0.56,
    defaultAmbient: 'rain',
    filterCutoff: 1950,
    filterQ: 2.2,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'sawtooth',
    leadGain: 0.22,
    bassGain: 0.36,
    arpGain: 0.09,
    drumGain: 0.22,
    vibratoHz: 4.5,
    echoSend: 0.26,
    arpRate: 2,
    bass: [
      C3, _, _, G2, C3, _, Eb3, _,   F3, _, _, C3, F3, _, Eb3, _,
      Ab2, _, _, Eb2, Ab2, _, C3, _, G2, _, _, D2, G2, _, B2, _,
      C3, _, _, G2, C3, _, Bb2, _,   Ab2, _, _, Eb2, F2, _, Ab2, _,
      D2, _, _, A2, G2, _, B2, _,    C3, _, G2, _, C3, _, _, _,
    ],
    lead: [
      G4, _, _, _, C5, _, Eb5, _,    D5, _, C5, _, Eb5, _, D5, _,
      C5, _, _, _, Ab4, _, Bb4, _,   G4, _, _, _, _, _, _, _,
      G4, _, _, _, C5, _, Eb5, _,    F5, _, Eb5, _, D5, _, C5, _,
      D5, _, _, _, B4, _, G4, _,     C5, _, _, _, _, _, _, _,
    ],
    chords: [
      [C4, Eb4, G4, D5],
      [F4, Ab4, C5, Eb5],
      [Ab4, C5, Eb5, G5],
      [G4, B4, D5, F5],
      [C4, Eb4, G4, Bb4],
      [F4, Ab4, C5, G5],
      [D4, F4, Ab4, B4],
      [C4, Eb4, G4, C5],
    ],
    drums: [
      'K', _, 'H', _, 'S', _, 'H', _,
      'K', _, 'H', 'K', 'S', _, 'O', _,
    ],
  },

  // 2. STADTKARTE (RUHIG / ANGESPANNT) — Loop District Noir (d-Moll Dorisch)
  city_calm: {
    id: 'city_calm',
    title: 'Loop District Noir',
    mood: 'Chicago Nacht',
    bpm: 86,
    swing: 0.6,
    defaultAmbient: 'rain',
    filterCutoff: 1550,
    filterQ: 1.5,
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'square',
    leadGain: 0.24,
    bassGain: 0.36,
    arpGain: 0.065,
    drumGain: 0.17,
    vibratoHz: 3.8,
    echoSend: 0.24,
    arpRate: 2,
    bass: [
      D3, _, _, _, A2, _, C3, _,    D3, _, _, _, F3, _, E3, _,
      G2, _, _, _, D3, _, F3, _,    A2, _, _, _, E3, _, G3, _,
      Bb2, _, _, _, F3, _, A3, _,   A2, _, _, _, E3, _, G3, _,
      D3, _, _, _, C3, _, Bb2, _,   A2, _, _, _, G2, _, A2, _,
    ],
    lead: [
      _, _, A4, _, D5, _, F5, _,    E5, _, _, _, _, _, _, _,
      _, _, G4, _, Bb4, _, D5, _,   C5, _, A4, _, _, _, _, _,
      _, _, F4, _, A4, _, D5, _,    Cs5, _, _, _, A4, _, _, _,
      F4, _, G4, _, A4, _, _, _,    _, _, _, _, _, _, _, _,
    ],
    chords: [
      [D4, F4, A4, C5],
      [D4, F4, A4, E5],
      [G4, Bb4, D5, F5],
      [A4, C5, E5, G5],
      [Bb4, D5, F5, A5],
      [A4, Cs5, E5, G5],
      [D4, F4, A4, C5],
      [A4, C5, E5, G5],
    ],
    drums: [
      'K', _, 'H', _, 'R', _, 'H', _,
      _, _, 'H', 'K', 'R', _, 'H', _,
    ],
  },

  // 3. STADTKARTE (HEISS / FAHNDUNG / KRIEG) — Fahndung & Ausnahmezustand (f-Moll)
  city_heat: {
    id: 'city_heat',
    title: 'Fahndung & Ausnahmezustand',
    mood: 'Alarmstufe',
    bpm: 116,
    swing: 0.52,
    defaultAmbient: 'city_heat',
    filterCutoff: 2150,
    filterQ: 2.8,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.19,
    bassGain: 0.28,
    arpGain: 0.085,
    drumGain: 0.26,
    vibratoHz: 5.5,
    echoSend: 0.2,
    arpRate: 1,
    bass: [
      F2, F2, _, F2, Ab2, _, G2, _,   F2, F2, _, F2, C3, _, Bb2, _,
      Db2, Db2, _, Db2, F2, _, Eb2, _, C2, C2, _, C2, E2, _, G2, _,
      F2, F2, _, F2, Ab2, _, C3, _,   Bb2, Bb2, _, Bb2, Db3, _, C3, _,
      Ab2, _, G2, _, F2, _, Eb2, _,   C2, _, E2, _, G2, _, C3, _,
    ],
    lead: [
      C5, _, _, _, Ab4, _, G4, _,    F4, _, _, _, _, _, C5, _,
      Db5, _, _, _, Bb4, _, Ab4, _,  G4, _, _, _, _, _, _, _,
      C5, _, Eb5, _, F5, _, _, _,    Eb5, _, Db5, _, C5, _, Bb4, _,
      C5, _, _, _, B4, _, C5, _,     G4, _, _, _, _, _, _, _,
    ],
    chords: [
      [F4, Ab4, C5],
      [F4, Ab4, C5],
      [Db4, F4, Ab4],
      [C4, E4, G4, Bb4],
      [F4, Ab4, C5],
      [Bb4, Db5, F5],
      [Ab4, C5, Eb5],
      [C4, E4, G4, B4],
    ],
    drums: [
      'K', _, 'H', 'H', 'S', _, 'H', 'K',
      'K', 'H', 'H', _, 'S', _, 'O', 'H',
    ],
  },

  // 4. SPEAKEASY (BLAUER ENGEL / HAFEN-DESTILLE / KNEIPEN-JOBS) — 1920er Jazz-Swing
  speakeasy: {
    id: 'speakeasy',
    title: 'Speakeasy Swing',
    mood: 'Flüsterkneipe',
    bpm: 112,
    swing: 0.64,
    defaultAmbient: 'speakeasy',
    filterCutoff: 1900,
    filterQ: 1.6,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'triangle',
    leadGain: 0.2,
    bassGain: 0.38,
    arpGain: 0.1,
    drumGain: 0.22,
    vibratoHz: 4.2,
    echoSend: 0.18,
    arpRate: 2,
    // Authentische Walking-Jazz-Bassline in g-Moll / Bb-Dur
    bass: [
      G2, _, Bb2, _, D3, _, F3, _,   C3, _, Eb3, _, G3, _, Fs3, _,
      G2, _, A2, _, Bb2, _, B2, _,   C3, _, D3, _, Eb3, _, E3, _,
      F2, _, A2, _, C3, _, Eb3, _,   Bb2, _, D3, _, F3, _, E3, _,
      Eb2, _, G2, _, D2, _, Fs2, _,  G2, _, D3, _, G2, _, Fs2, _,
    ],
    lead: [
      D5, _, _, Bb4, G4, _, Bb4, _,  C5, _, Cs5, D5, _, _, _, _,
      F5, _, D5, _, Bb4, _, G4, _,   C5, _, _, _, _, _, _, _,
      Eb5, _, C5, _, A4, _, F4, _,   D5, _, Bb4, _, F4, _, _, _,
      G4, _, Bb4, _, Cs5, _, D5, _,  G4, _, _, _, _, _, _, _,
    ],
    chords: [
      [G4, Bb4, D5, F5],
      [C4, Eb4, G4, Bb4],
      [G4, Bb4, D5, F5],
      [C4, E4, G4, Bb4],
      [F4, A4, C5, Eb5],
      [Bb4, D5, F5, A5],
      [D4, Fs4, A4, C5],
      [G4, Bb4, D5, E5],
    ],
    drums: [
      'K', _, 'H', 'H', 'R', _, 'H', 'H',
      'K', _, 'O', 'H', 'R', _, 'H', _,
    ],
  },

  // 5. GRAND CASINO — Art-Deco Glamour & Roulette Swing (G-Dur / e-Moll)
  casino: {
    id: 'casino',
    title: 'Grand Casino Glamour',
    mood: 'Spielsalon',
    bpm: 120,
    swing: 0.62,
    defaultAmbient: 'casino',
    filterCutoff: 2450,
    filterQ: 1.4,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'triangle',
    leadGain: 0.2,
    bassGain: 0.35,
    arpGain: 0.11,
    drumGain: 0.22,
    vibratoHz: 4.8,
    echoSend: 0.22,
    arpRate: 1,
    bass: [
      E2, _, G2, _, B2, _, D3, _,    A2, _, C3, _, E3, _, Eb3, _,
      D2, _, Fs2, _, A2, _, C3, _,   G2, _, B2, _, D3, _, Fs2, _,
      C3, _, E3, _, G3, _, B2, _,    B2, _, Ds3, _, Fs3, _, A2, _,
      E2, _, G2, _, B2, _, D3, _,    B2, _, Fs2, _, B2, _, Ds2, _,
    ],
    lead: [
      B4, _, E5, _, G5, _, Fs5, _,   E5, _, C5, _, A4, _, _, _,
      A4, _, D5, _, Fs5, _, E5, _,   D5, _, B4, _, G4, _, _, _,
      G4, _, C5, _, E5, _, G5, _,    Fs5, _, Ds5, _, B4, _, _, _,
      E5, _, G5, _, B5, _, G5, _,    Fs5, _, _, _, _, _, _, _,
    ],
    chords: [
      [E4, G4, B4, D5],
      [A4, C5, E5, G5],
      [D4, Fs4, A4, C5],
      [G4, B4, D5, Fs5],
      [C5, E5, G5, B5],
      [B4, Ds5, Fs5, A5],
      [E4, G4, B4, Fs5],
      [B4, Ds5, Fs5, A5],
    ],
    drums: [
      'K', _, 'H', 'H', 'S', _, 'H', 'H',
      'K', _, 'O', 'H', 'S', _, 'H', 'R',
    ],
  },

  // 6. HINTERZIMMER & SCHWARZMARKT — Kredit-Hai, Waffen, Blüten, U-Bahn, Autohaus
  underworld: {
    id: 'underworld',
    title: 'Hinterzimmer & Schwarzmarkt',
    mood: 'Unterwelt',
    bpm: 94,
    swing: 0.54,
    defaultAmbient: 'underworld',
    filterCutoff: 1450,
    filterQ: 3.1,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.17,
    bassGain: 0.3,
    arpGain: 0.08,
    drumGain: 0.2,
    vibratoHz: 3.2,
    echoSend: 0.25,
    arpRate: 2,
    bass: [
      A2, _, _, E2, A2, _, Bb2, _,   A2, _, _, E2, G2, _, F2, _,
      E2, _, _, B2, E2, _, F2, _,    E2, _, _, D2, C2, _, E2, _,
      A2, _, _, E2, C3, _, Bb2, _,   G2, _, _, D2, F2, _, E2, _,
      Bb2, _, _, F2, E2, _, Gs2, _,  A2, _, E2, _, A2, _, _, _,
    ],
    lead: [
      E5, _, _, _, F5, _, E5, _,     C5, _, _, _, _, _, _, _,
      B4, _, _, _, C5, _, B4, _,     Gs4, _, _, _, _, _, _, _,
      A4, _, C5, _, E5, _, F5, _,    E5, _, D5, _, C5, _, B4, _,
      Bb4, _, _, _, Gs4, _, _, _,    A4, _, _, _, _, _, _, _,
    ],
    chords: [
      [A3, C4, E4],
      [A3, Bb3, E4],
      [E4, Gs4, B4],
      [E4, G4, B4],
      [A3, C4, E4, G4],
      [D4, F4, A4],
      [Bb3, D4, F4],
      [E4, Gs4, B4, D5],
    ],
    drums: [
      'K', _, _, 'H', 'R', _, 'H', _,
      'K', _, 'H', _, 'T', _, 'H', _,
    ],
  },

  // 7. MACHT & SALON — Bank, Hotel Palace, Juwelier, Rathaus, Bahnhof, Läden, Klinik
  establishment: {
    id: 'establishment',
    title: 'Macht & Salon',
    mood: 'Gediegen',
    bpm: 84,
    swing: 0.5,
    defaultAmbient: 'hall',
    filterCutoff: 1700,
    filterQ: 1.2,
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'triangle',
    leadGain: 0.23,
    bassGain: 0.34,
    arpGain: 0.1,
    drumGain: 0.13,
    vibratoHz: 3.5,
    echoSend: 0.28,
    arpRate: 2,
    bass: [
      E3, _, _, B2, E3, _, G3, _,    C3, _, _, G2, C3, _, E3, _,
      A2, _, _, E2, A2, _, C3, _,    B2, _, _, Fs2, B2, _, Ds3, _,
      E3, _, _, B2, G3, _, Fs3, _,   C3, _, _, G2, A2, _, C3, _,
      Fs2, _, _, C3, B2, _, Ds3, _,  E3, _, B2, _, E3, _, _, _,
    ],
    lead: [
      B4, _, _, _, G4, _, Fs4, _,    E4, _, _, _, _, _, G4, _,
      A4, _, _, _, C5, _, B4, _,     Fs4, _, _, _, _, _, _, _,
      B4, _, E5, _, D5, _, C5, _,    E5, _, _, _, C5, _, A4, _,
      B4, _, _, _, Ds5, _, Fs5, _,   E5, _, _, _, _, _, _, _,
    ],
    chords: [
      [E4, G4, B4],
      [C4, E4, G4, B4],
      [A4, C5, E5],
      [B4, Ds5, Fs5],
      [E4, G4, B4, D5],
      [C4, E4, G4, A4],
      [Fs4, A4, C5, E5],
      [E4, G4, B4],
    ],
    drums: [
      'K', _, _, _, 'H', _, _, _,
      _, _, 'H', _, 'R', _, _, _,
    ],
  },

  // 8. EINBRUCH & SCHMUGGEL — Stealth, Tresor, Schachtraub, Boot, Breakout, Presse, Hotwire
  stealth: {
    id: 'stealth',
    title: 'Schatten & Tresor',
    mood: 'Hochspannung',
    bpm: 108,
    swing: 0.5,
    defaultAmbient: 'stealth',
    filterCutoff: 1650,
    filterQ: 3.4,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'square',
    leadGain: 0.16,
    bassGain: 0.35,
    arpGain: 0.08,
    drumGain: 0.21,
    vibratoHz: 2.5,
    echoSend: 0.22,
    arpRate: 1,
    bass: [
      Cs3, _, _, Cs3, _, _, G2, _,   Cs3, _, E3, _, D3, _, _, _,
      Cs3, _, _, Cs3, _, _, B2, _,   A2, _, _, _, Gs2, _, _, _,
      Cs3, _, _, Cs3, E3, _, G3, _,  Fs3, _, _, _, D3, _, _, _,
      A2, _, _, Fs2, Gs2, _, B2, _,  Cs3, _, Gs2, _, Cs3, _, _, _,
    ],
    lead: [
      _, _, _, _, Gs5, _, _, _,      G5, _, Fs5, _, _, _, _, _,
      _, _, _, _, E5, _, _, _,       Ds5, _, _, _, _, _, _, _,
      Cs5, _, E5, _, G5, _, _, _,    Fs5, _, E5, _, D5, _, _, _,
      Cs5, _, _, _, B4, _, Gs4, _,   Cs5, _, _, _, _, _, _, _,
    ],
    chords: [
      [Cs4, E4, Gs4],
      [Cs4, E4, G4],
      [A3, Cs4, E4],
      [Gs3, B3, Ds4, Fs4],
      [Cs4, E4, G4, Bb4],
      [Fs4, A4, Cs5],
      [A3, C4, Ds4, Fs4],
      [Gs3, B3, Ds4],
    ],
    drums: [
      'K', 'H', 'H', 'H', 'R', 'H', 'H', 'H',
      'K', 'H', 'H', 'K', 'R', 'H', 'O', 'H',
    ],
  },

  // 9. ACTION — Schießerei, Chicago Chase, Boss-Duell, Revierangriff (148 BPM e-Moll)
  action: {
    id: 'action',
    title: 'Tommy-Gun & Fluchtjagd',
    mood: 'Gefecht',
    bpm: 148,
    swing: 0.5,
    defaultAmbient: 'none',
    filterCutoff: 3100,
    filterQ: 2.6,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.23,
    bassGain: 0.31,
    arpGain: 0.1,
    drumGain: 0.3,
    vibratoHz: 6.2,
    echoSend: 0.14,
    arpRate: 1,
    bass: [
      E2, E2, E3, E2, E2, E2, G2, E2,  E2, E2, A2, E2, G2, E2, Fs2, E2,
      C2, C2, C3, C2, C2, C2, D2, C2,  B2, B2, Ds3, B2, Fs2, B2, A2, Fs2,
      E2, E2, E3, E2, G2, G2, B2, G2,  A2, A2, C3, A2, G2, G2, Fs2, E2,
      C2, C2, E2, G2, B2, B2, Ds3, Fs3, E2, E2, B2, G2, E2, _, B2, _,
    ],
    lead: [
      E5, _, G5, _, B5, _, A5, G5,   Fs5, _, E5, _, D5, _, B4, _,
      C5, _, E5, _, G5, _, Fs5, E5,  Ds5, _, Fs5, _, B5, _, _, _,
      E5, E5, G5, _, B5, _, C6, _,   B5, _, A5, G5, Fs5, _, E5, _,
      G5, _, Fs5, E5, Ds5, _, B4, _, E5, _, _, _, _, _, _, _,
    ],
    chords: [
      [E4, G4, B4],
      [E4, A4, C5],
      [C4, E4, G4],
      [B4, Ds5, Fs5],
      [E4, G4, B4, D5],
      [A4, C5, E5],
      [C4, E4, G4, B4],
      [B4, Ds5, Fs5, A5],
    ],
    drums: [
      'K', 'H', 'S', 'H', 'K', 'K', 'S', 'O',
      'K', 'H', 'S', 'K', 'K', 'H', 'S', 'S',
    ],
  },

  // 10. RATHAUS-ATTENTAT — Scharfschützen-Minimalismus (d-Moll, 68 BPM)
  sniper: {
    id: 'sniper',
    title: 'Atem des Scharfschützen',
    mood: 'Attentat',
    bpm: 68,
    swing: 0.5,
    defaultAmbient: 'wind',
    filterCutoff: 1100,
    filterQ: 4.0,
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'triangle',
    leadGain: 0.16,
    bassGain: 0.38,
    arpGain: 0.04,
    drumGain: 0.32,
    vibratoHz: 2.0,
    echoSend: 0.32,
    arpRate: 0,
    bass: [
      D2, _, _, _, _, _, _, _,       _, _, _, _, _, _, _, _,
      Eb2, _, _, _, _, _, _, _,      _, _, _, _, D2, _, _, _,
    ],
    lead: [
      _, _, _, _, _, _, _, _,        A5, _, _, _, _, _, _, _,
      _, _, _, _, _, _, _, _,        Ab5, _, _, _, _, _, _, _,
    ],
    chords: [
      [D4, Ab4],
      [D4, Eb4],
      [D4, A4],
      [Cs4, G4],
    ],
    drums: [
      'B', _, 'B', _, _, _, _, _,
      _, _, _, _, _, _, _, _,
    ],
  },

  // 11. POLIZEI, SCHWURGERICHT & KNAST — Gesetz & Urteil (d-Moll Marsch)
  law: {
    id: 'law',
    title: 'Gesetz & Schwurgericht',
    mood: 'Justiz',
    bpm: 80,
    swing: 0.5,
    defaultAmbient: 'hall',
    filterCutoff: 1500,
    filterQ: 1.8,
    leadWave: 'square',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.2,
    bassGain: 0.3,
    arpGain: 0.07,
    drumGain: 0.26,
    vibratoHz: 2.8,
    echoSend: 0.3,
    arpRate: 2,
    bass: [
      D2, _, _, _, A2, _, _, _,      D2, _, _, _, F2, _, E2, _,
      Bb2, _, _, _, F2, _, _, _,     A2, _, _, _, E2, _, A2, _,
      G2, _, _, _, D2, _, _, _,      Bb2, _, _, _, G2, _, _, _,
      A2, _, _, _, Cs3, _, A2, _,    D2, _, A2, _, D2, _, _, _,
    ],
    lead: [
      D4, _, _, _, F4, _, A4, _,     G4, _, _, _, F4, _, E4, _,
      D4, _, _, _, Bb4, _, A4, _,    E4, _, _, _, _, _, _, _,
      G4, _, _, _, Bb4, _, A4, _,    G4, _, F4, _, E4, _, D4, _,
      E4, _, _, _, Cs4, _, E4, _,    D4, _, _, _, _, _, _, _,
    ],
    chords: [
      [D4, F4, A4],
      [D4, F4, A4],
      [Bb3, D4, F4],
      [A3, Cs4, E4],
      [G4, Bb4, D5],
      [Bb3, D4, G4],
      [A3, Cs4, E4, G4],
      [D4, F4, A4],
    ],
    drums: [
      'T', _, _, _, 'S', _, _, _,
      'T', _, 'T', _, 'S', _, _, _,
    ],
  },

  // 12a. FINALE (SIEG / HALL OF FAME) — Chef der Unterwelt (C-Dur / a-Moll)
  victory: {
    id: 'victory',
    title: 'Chef der Unterwelt',
    mood: 'Triumph',
    bpm: 102,
    swing: 0.54,
    defaultAmbient: 'none',
    filterCutoff: 2550,
    filterQ: 1.5,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'sawtooth',
    leadGain: 0.24,
    bassGain: 0.35,
    arpGain: 0.095,
    drumGain: 0.24,
    vibratoHz: 5.0,
    echoSend: 0.28,
    arpRate: 2,
    bass: [
      C3, _, _, G2, C3, _, E3, _,    A2, _, _, E2, A2, _, C3, _,
      F2, _, _, C3, F3, _, A2, _,    G2, _, _, D3, G3, _, B2, _,
      C3, _, _, G2, E3, _, G3, _,    F3, _, _, C3, D3, _, F3, _,
      G2, _, _, B2, D3, _, G3, _,    C3, _, G2, _, C3, _, _, _,
    ],
    lead: [
      G4, _, C5, _, E5, _, G5, _,    E5, _, _, _, C5, _, _, _,
      A4, _, C5, _, F5, _, E5, _,    D5, _, _, _, _, _, _, _,
      G4, _, C5, _, E5, _, G5, _,    A5, _, G5, _, F5, _, E5, _,
      D5, _, G5, _, B5, _, A5, G5,   C6, _, _, _, _, _, _, _,
    ],
    chords: [
      [C4, E4, G4, B4],
      [A4, C5, E5, G5],
      [F4, A4, C5, E5],
      [G4, B4, D5, F5],
      [C4, E4, G4, C5],
      [F4, A4, C5, D5],
      [G4, B4, D5, G5],
      [C4, E4, G4, C5],
    ],
    drums: [
      'K', _, 'H', _, 'S', _, 'H', 'K',
      'K', _, 'H', 'K', 'S', _, 'O', _,
    ],
  },

  // 12b. FINALE (NIEDERLAGE / GAME OVER) — Regen über Chicago (c-Moll Elegie)
  defeat: {
    id: 'defeat',
    title: 'Regen über Chicago',
    mood: 'Noir-Elegie',
    bpm: 72,
    swing: 0.52,
    defaultAmbient: 'rain',
    filterCutoff: 1250,
    filterQ: 1.4,
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'triangle',
    leadGain: 0.24,
    bassGain: 0.34,
    arpGain: 0.08,
    drumGain: 0.12,
    vibratoHz: 3.4,
    echoSend: 0.34,
    arpRate: 2,
    bass: [
      C3, _, _, _, _, _, G2, _,      Bb2, _, _, _, _, _, F2, _,
      Ab2, _, _, _, _, _, Eb2, _,    G2, _, _, _, _, _, D2, _,
      F2, _, _, _, _, _, C3, _,      Eb2, _, _, _, _, _, Bb2, _,
      D2, _, _, _, G2, _, _, _,      C2, _, _, _, _, _, _, _,
    ],
    lead: [
      Eb5, _, _, _, D5, _, C5, _,    D5, _, _, _, _, _, _, _,
      C5, _, _, _, Bb4, _, Ab4, _,   G4, _, _, _, _, _, _, _,
      Ab4, _, _, _, G4, _, F4, _,    G4, _, _, _, Eb4, _, _, _,
      F4, _, _, _, D4, _, B3, _,     C4, _, _, _, _, _, _, _,
    ],
    chords: [
      [C4, Eb4, G4],
      [Bb3, D4, F4],
      [Ab3, C4, Eb4],
      [G3, B3, D4],
      [F3, Ab3, C4],
      [Eb3, G3, Bb3],
      [D3, F3, Ab3, B3],
      [C3, Eb3, G3],
    ],
    drums: [
      'K', _, _, _, _, _, 'H', _,
      _, _, _, _, 'R', _, _, _,
    ],
  },
};
