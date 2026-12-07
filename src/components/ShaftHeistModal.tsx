import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { BAR_RETURN_BONUS_MULT } from '../game/barJobs';
import { C64, LOCATIONS } from '../game/constants';
import { formatMoney } from '../game/engine';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';
import type { ShaftHeistState, TaskDifficulty } from '../game/types';

export interface ShaftHeistResult {
  success: boolean;
  totalLoot: number;
  bonusLoot: number;
  pointsEarned: number;
  hitsTaken: number;
  autoResolved?: boolean;
  returnToBar?: boolean;
}

interface ShaftHeistModalProps {
  heist: ShaftHeistState;
  hasSafecracker: boolean;
  hasScanner: boolean;
  onComplete: (res: ShaftHeistResult) => void;
  onCancel: () => void;
}

interface LaserHazard {
  kind: 'laser';
  y: number;
  period: number;
  phase: number;
  duty: number;
}

interface SteamHazard {
  kind: 'steam';
  y: number;
  side: 'left' | 'right';
  period: number;
  phase: number;
  reach: number;
}

interface BladeHazard {
  kind: 'blade';
  y: number;
  x: number;
  w: number;
  speed: number;
  dir: 1 | -1;
}

type Hazard = LaserHazard | SteamHazard | BladeHazard;

interface LootItem {
  id: number;
  x: number;
  y: number;
  value: number;
  kind: 'cash' | 'diamond';
  collected: boolean;
}

const VIEW_W = 280;
const VIEW_H = 300;
const SHAFT_LEFT = 42;
const SHAFT_RIGHT = VIEW_W - 42;
const SHAFT_W = SHAFT_RIGHT - SHAFT_LEFT;
const WORLD_H = 820; // 5 Etagen
const HATCH_Y = 30;
const VAULT_Y = WORLD_H - 42;

const DIFF_CONFIG: Record<
  TaskDifficulty,
  { shields: number; timeSec: number; speedMult: number; autoBaseChance: number }
> = {
  easy: { shields: 4, timeSec: 52, speedMult: 0.78, autoBaseChance: 0.78 },
  medium: { shields: 3, timeSec: 44, speedMult: 0.92, autoBaseChance: 0.64 },
  hard: { shields: 2, timeSec: 38, speedMult: 1.08, autoBaseChance: 0.5 },
};

function buildHazards(speedMult: number): Hazard[] {
  return [
    { kind: 'blade', y: 150, x: SHAFT_LEFT + 30, w: 58, speed: 62 * speedMult, dir: 1 },
    { kind: 'steam', y: 245, side: 'left', period: 3.1 / speedMult, phase: 0.4, reach: 108 },
    { kind: 'laser', y: 345, period: 3.3 / speedMult, phase: 1.1, duty: 0.42 },
    { kind: 'blade', y: 445, x: SHAFT_RIGHT - 86, w: 62, speed: 78 * speedMult, dir: -1 },
    { kind: 'steam', y: 540, side: 'right', period: 2.9 / speedMult, phase: 0.9, reach: 112 },
    { kind: 'laser', y: 635, period: 3.0 / speedMult, phase: 0.2, duty: 0.45 },
    { kind: 'blade', y: 715, x: SHAFT_LEFT + 55, w: 54, speed: 88 * speedMult, dir: 1 },
  ];
}

function buildLootItems(source: ShaftHeistState['source']): LootItem[] {
  const baseCash = source === 'bank' ? 160 : source === 'jeweler' ? 140 : 90;
  const baseDia = source === 'jeweler' ? 280 : source === 'bank' ? 220 : 140;
  return [
    { id: 1, x: SHAFT_LEFT + 36, y: 195, value: baseCash, kind: 'cash', collected: false },
    { id: 2, x: SHAFT_RIGHT - 36, y: 295, value: baseDia, kind: 'diamond', collected: false },
    { id: 3, x: VIEW_W / 2, y: 395, value: baseCash, kind: 'cash', collected: false },
    { id: 4, x: SHAFT_LEFT + 38, y: 495, value: baseDia, kind: 'diamond', collected: false },
    { id: 5, x: SHAFT_RIGHT - 38, y: 590, value: baseCash, kind: 'cash', collected: false },
    { id: 6, x: VIEW_W / 2 + 24, y: 678, value: baseDia, kind: 'diamond', collected: false },
  ];
}

export const ShaftHeistModal: React.FC<ShaftHeistModalProps> = ({
  heist,
  hasSafecracker,
  hasScanner,
  onComplete,
  onCancel,
}) => {
  const difficulty: TaskDifficulty = heist.difficulty ?? 'hard';
  const cfg = DIFF_CONFIG[difficulty];
  const maxShields = cfg.shields + (hasSafecracker ? 1 : 0);
  const autoChance = Math.min(0.92, cfg.autoBaseChance + (hasSafecracker ? 0.12 : 0));
  const diffMeta = TASK_DIFFICULTY_META[difficulty];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef({ left: false, right: false, up: false, down: false, brake: false });

  const [hud, setHud] = useState({
    phase: 'descent' as 'descent' | 'ascent',
    depthPct: 0,
    timeLeft: cfg.timeSec,
    shields: maxShields,
    bonusLoot: 0,
    hits: 0,
  });
  const [outcome, setOutcome] = useState<ShaftHeistResult | null>(null);

  const stateRef = useRef({
    px: VIEW_W / 2,
    py: HATCH_Y + 18,
    hasCase: false,
    shields: maxShields,
    hits: 0,
    invuln: 0,
    timeLeft: cfg.timeSec,
    elapsed: 0,
    bonusLoot: 0,
    hazards: buildHazards(cfg.speedMult),
    loot: buildLootItems(heist.source),
    done: false,
  });

  const finishRun = useCallback(
    (success: boolean, bonusRaw: number, hitsTaken: number, autoResolved = false) => {
      if (stateRef.current.done) return;
      stateRef.current.done = true;
      const scaledBonus = scaleReward(bonusRaw, difficulty, 10);
      const totalLoot = success ? heist.baseLoot + scaledBonus : 0;
      const pointsEarned = success ? heist.rewardPoints + (hitsTaken === 0 ? 40 : 0) : 0;
      if (success) {
        sidAudio.fanfare();
      } else {
        sidAudio.siren();
      }
      setOutcome({
        success,
        totalLoot,
        bonusLoot: scaledBonus,
        pointsEarned,
        hitsTaken,
        autoResolved,
      });
    },
    [difficulty, heist.baseLoot, heist.rewardPoints]
  );

  const handleAutoResolve = () => {
    if (outcome) return;
    sidAudio.keyClick();
    const won = Math.random() < autoChance;
    const bonusRaw = won ? (Math.random() < 0.55 ? 240 : 120) : 0;
    const hits = won ? 1 : maxShields; // Auto-Wertung zählt nicht als 0-Treffer-Trophäe
    finishRun(won, bonusRaw, hits, true);
  };

  // Keyboard Controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = true;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = true;
      if (k === 'arrowup' || k === 'w') keysRef.current.up = true;
      if (k === 'arrowdown' || k === 's') keysRef.current.down = true;
      if (k === ' ') keysRef.current.brake = true;
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      if (k === 'arrowup' || k === 'w') keysRef.current.up = false;
      if (k === 'arrowdown' || k === 's') keysRef.current.down = false;
      if (k === ' ') keysRef.current.brake = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // 60fps Game & Canvas Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const warnLead = hasScanner ? 0.85 : 0.45;

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const st = stateRef.current;

      if (!st.done) {
        st.elapsed += dt;
        st.timeLeft = Math.max(0, st.timeLeft - dt);
        if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);

        // Bewegung
        const keys = keysRef.current;
        const speedMultUp = st.hasCase ? 1.12 : 1.0;
        const vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        const vy = keys.brake ? 0 : (keys.down ? 1 : 0) - (keys.up ? 1 : 0);

        st.px = Math.max(SHAFT_LEFT + 12, Math.min(SHAFT_RIGHT - 12, st.px + vx * 128 * dt));
        st.py = Math.max(HATCH_Y + 6, Math.min(VAULT_Y, st.py + vy * 145 * dt));

        // Hindernisse bewegen & Kollision prüfen
        const playerR = 9;
        let hitNow = false;
        const phaseBoost = st.hasCase ? 1.14 : 1.0;

        for (const hz of st.hazards) {
          if (hz.kind === 'blade') {
            hz.x += hz.dir * hz.speed * phaseBoost * dt;
            if (hz.x <= SHAFT_LEFT + 2) {
              hz.x = SHAFT_LEFT + 2;
              hz.dir = 1;
            } else if (hz.x + hz.w >= SHAFT_RIGHT - 2) {
              hz.x = SHAFT_RIGHT - 2 - hz.w;
              hz.dir = -1;
            }
            if (
              st.invuln <= 0 &&
              Math.abs(st.py - hz.y) < playerR + 5 &&
              st.px + playerR > hz.x &&
              st.px - playerR < hz.x + hz.w
            ) {
              hitNow = true;
            }
          } else if (hz.kind === 'laser') {
            const cyc = ((st.elapsed * speedMultUp + hz.phase) % hz.period) / hz.period;
            const active = cyc < hz.duty;
            if (active && st.invuln <= 0 && Math.abs(st.py - hz.y) < playerR + 3) {
              hitNow = true;
            }
          } else if (hz.kind === 'steam') {
            const cyc = ((st.elapsed * speedMultUp + hz.phase) % hz.period) / hz.period;
            const active = cyc < 0.36;
            if (active && st.invuln <= 0 && Math.abs(st.py - hz.y) < playerR + 8) {
              const x0 = hz.side === 'left' ? SHAFT_LEFT : SHAFT_RIGHT - hz.reach;
              const x1 = hz.side === 'left' ? SHAFT_LEFT + hz.reach : SHAFT_RIGHT;
              if (st.px + playerR > x0 && st.px - playerR < x1) {
                hitNow = true;
              }
            }
          }
        }

        if (hitNow) {
          st.shields -= 1;
          st.hits += 1;
          st.invuln = 1.25;
          sidAudio.error();
          if (st.shields <= 0) {
            finishRun(false, st.bonusLoot, st.hits, false);
          }
        }

        // Neben-Beute einsammeln
        for (const item of st.loot) {
          if (item.collected) continue;
          const dx = st.px - item.x;
          const dy = st.py - item.y;
          if (dx * dx + dy * dy < 19 * 19) {
            item.collected = true;
            st.bonusLoot += item.value;
            sidAudio.cash();
          }
        }

        // Haupt-Tresorkoffer am Boden greifen
        if (!st.hasCase && st.py >= VAULT_Y - 14 && Math.abs(st.px - VIEW_W / 2) < 34) {
          st.hasCase = true;
          sidAudio.sonarPing();
        }

        // Dachluke erreicht nach Koffer-Aufnahme -> SIEG!
        if (st.hasCase && st.py <= HATCH_Y + 14) {
          finishRun(true, st.bonusLoot, st.hits, false);
        }

        // Zeit abgelaufen
        if (st.timeLeft <= 0 && !st.done) {
          finishRun(false, st.bonusLoot, st.hits + 1, false);
        }

        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          setHud({
            phase: st.hasCase ? 'ascent' : 'descent',
            depthPct: Math.min(100, Math.max(0, Math.round(((st.py - HATCH_Y) / (VAULT_Y - HATCH_Y)) * 100))),
            timeLeft: Math.ceil(st.timeLeft),
            shields: st.shields,
            bonusLoot: scaleReward(st.bonusLoot, difficulty, 10),
            hits: st.hits,
          });
        }
      }

      // === RENDER VIC-II CANVAS ===
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, st.py - VIEW_H * 0.45));

        // Hintergrund
        ctx.fillStyle = '#07070C';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        // Schacht-Seitenwände (Ziegel / Beton)
        ctx.fillStyle = '#2B2B33';
        ctx.fillRect(0, 0, SHAFT_LEFT, VIEW_H);
        ctx.fillRect(SHAFT_RIGHT, 0, VIEW_W - SHAFT_RIGHT, VIEW_H);
        ctx.fillStyle = '#4A4A55';
        const brickOffset = -(Math.floor(camY) % 24);
        for (let by = brickOffset; by < VIEW_H; by += 24) {
          ctx.fillRect(4, by, SHAFT_LEFT - 8, 2);
          ctx.fillRect(SHAFT_RIGHT + 4, by, VIEW_W - SHAFT_RIGHT - 8, 2);
          ctx.fillRect(20, by, 2, 12);
          ctx.fillRect(SHAFT_RIGHT + 18, by + 12, 2, 12);
        }
        // Schachtkanten
        ctx.fillStyle = '#7B7B7B';
        ctx.fillRect(SHAFT_LEFT - 2, 0, 2, VIEW_H);
        ctx.fillRect(SHAFT_RIGHT, 0, 2, VIEW_H);

        // Etagen-Markierungen (1..5)
        ctx.font = 'bold 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        for (let fl = 1; fl <= 5; fl++) {
          const fy = fl * 150 - camY;
          if (fy < -12 || fy > VIEW_H + 12) continue;
          ctx.fillStyle = '#181826';
          ctx.fillRect(SHAFT_LEFT, fy, SHAFT_W, 2);
          ctx.fillStyle = C64.lightGrey;
          ctx.fillText(`U${fl}`, 20, fy + 3);
        }

        // Dachluke (Ziel beim Aufstieg)
        const hatchScreenY = HATCH_Y - camY;
        if (hatchScreenY > -30 && hatchScreenY < VIEW_H + 20) {
          ctx.fillStyle = st.hasCase ? C64.lightGreen : C64.blue;
          ctx.fillRect(VIEW_W / 2 - 36, hatchScreenY - 14, 72, 14);
          ctx.fillStyle = C64.black;
          ctx.font = 'bold 8px "IBM Plex Mono", monospace';
          ctx.fillText(st.hasCase ? '▲ AUSGANG ▲' : 'DACHLUKE', VIEW_W / 2, hatchScreenY - 4);
        }

        // Tresorboden & Hauptkoffer
        const vaultScreenY = VAULT_Y - camY;
        if (vaultScreenY > -20 && vaultScreenY < VIEW_H + 40) {
          ctx.fillStyle = '#3A3A48';
          ctx.fillRect(SHAFT_LEFT, vaultScreenY + 10, SHAFT_W, 40);
          ctx.fillStyle = C64.yellow;
          ctx.fillRect(SHAFT_LEFT, vaultScreenY + 10, SHAFT_W, 3);
          if (!st.hasCase) {
            const pulse = Math.floor(st.elapsed * 6) % 2 === 0;
            ctx.fillStyle = pulse ? C64.yellow : C64.white;
            ctx.fillRect(VIEW_W / 2 - 16, vaultScreenY - 8, 32, 18);
            ctx.fillStyle = C64.brown;
            ctx.fillRect(VIEW_W / 2 - 14, vaultScreenY - 6, 28, 14);
            ctx.fillStyle = C64.yellow;
            ctx.fillText('$$$', VIEW_W / 2, vaultScreenY + 4);
          } else {
            ctx.fillStyle = C64.lightGreen;
            ctx.fillText('KOFFER GESICHERT — HOCH!', VIEW_W / 2, vaultScreenY + 26);
          }
        }

        // Neben-Beute
        for (const item of st.loot) {
          if (item.collected) continue;
          const sy = item.y - camY;
          if (sy < -16 || sy > VIEW_H + 16) continue;
          if (item.kind === 'diamond') {
            ctx.fillStyle = C64.cyan;
            ctx.fillRect(item.x - 6, sy - 6, 12, 12);
            ctx.fillStyle = C64.white;
            ctx.fillRect(item.x - 2, sy - 4, 4, 4);
          } else {
            ctx.fillStyle = C64.lightGreen;
            ctx.fillRect(item.x - 7, sy - 5, 14, 10);
            ctx.fillStyle = C64.black;
            ctx.fillText('$', item.x, sy + 3);
          }
        }

        // Hindernisse
        const speedMultUp = st.hasCase ? 1.12 : 1.0;
        for (const hz of st.hazards) {
          const sy = hz.y - camY;
          if (sy < -20 || sy > VIEW_H + 20) continue;

          if (hz.kind === 'blade') {
            ctx.fillStyle = '#555562';
            ctx.fillRect(hz.x, sy - 5, hz.w, 10);
            ctx.fillStyle = C64.lightRed;
            ctx.fillRect(hz.x + 2, sy - 2, hz.w - 4, 4);
            ctx.fillStyle = C64.white;
            for (let gx = hz.x + 6; gx < hz.x + hz.w - 4; gx += 12) {
              ctx.fillRect(gx, sy - 5, 2, 10);
            }
          } else if (hz.kind === 'laser') {
            const tInCycle = (st.elapsed * speedMultUp + hz.phase) % hz.period;
            const active = tInCycle / hz.period < hz.duty;
            const warn = !active && hz.period - tInCycle < warnLead;
            // Emitter an beiden Wänden
            ctx.fillStyle = active ? C64.lightRed : warn ? C64.yellow : '#555562';
            ctx.fillRect(SHAFT_LEFT - 5, sy - 4, 7, 8);
            ctx.fillRect(SHAFT_RIGHT - 2, sy - 4, 7, 8);
            if (active) {
              ctx.fillStyle = C64.red;
              ctx.fillRect(SHAFT_LEFT, sy - 3, SHAFT_W, 6);
              ctx.fillStyle = C64.white;
              ctx.fillRect(SHAFT_LEFT, sy - 1, SHAFT_W, 2);
            } else if (warn) {
              ctx.fillStyle = C64.yellow;
              for (let lx = SHAFT_LEFT + 6; lx < SHAFT_RIGHT - 6; lx += 14) {
                ctx.fillRect(lx, sy - 1, 6, 2);
              }
            }
          } else if (hz.kind === 'steam') {
            const tInCycle = (st.elapsed * speedMultUp + hz.phase) % hz.period;
            const active = tInCycle / hz.period < 0.36;
            const warn = !active && hz.period - tInCycle < warnLead;
            const vx = hz.side === 'left' ? SHAFT_LEFT - 6 : SHAFT_RIGHT;
            ctx.fillStyle = active ? C64.cyan : warn ? C64.yellow : '#666672';
            ctx.fillRect(vx, sy - 6, 6, 12);
            if (active) {
              const x0 = hz.side === 'left' ? SHAFT_LEFT : SHAFT_RIGHT - hz.reach;
              ctx.fillStyle = 'rgba(117, 206, 200, 0.78)';
              ctx.fillRect(x0, sy - 8, hz.reach, 16);
              ctx.fillStyle = C64.white;
              ctx.fillRect(x0 + 4, sy - 3, hz.reach - 8, 6);
            } else if (warn) {
              const wx = hz.side === 'left' ? SHAFT_LEFT + 4 : SHAFT_RIGHT - 18;
              ctx.fillStyle = C64.yellow;
              ctx.fillRect(wx, sy - 2, 14, 4);
            }
          }
        }

        // Seil von der Dachluke zum Spieler
        const pyScreen = st.py - camY;
        ctx.strokeStyle = C64.yellow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(VIEW_W / 2, Math.max(0, hatchScreenY));
        ctx.lineTo(st.px, pyScreen - 8);
        ctx.stroke();

        // Spieler-Sprite (Gangster am Seil)
        const blinkSkip = st.invuln > 0 && Math.floor(st.elapsed * 16) % 2 === 0;
        if (!blinkSkip) {
          // Körper
          ctx.fillStyle = C64.lightBlue;
          ctx.fillRect(st.px - 7, pyScreen - 6, 14, 14);
          // Kopf + Fedora
          ctx.fillStyle = '#F2C9A0';
          ctx.fillRect(st.px - 4, pyScreen - 11, 8, 6);
          ctx.fillStyle = C64.black;
          ctx.fillRect(st.px - 7, pyScreen - 13, 14, 3);
          ctx.fillRect(st.px - 4, pyScreen - 16, 8, 3);
          // Koffer in der Hand wenn aufgenommen
          if (st.hasCase) {
            ctx.fillStyle = C64.yellow;
            ctx.fillRect(st.px + 6, pyScreen + 2, 8, 6);
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, finishRun, hasScanner]);

  const bindTouch = (dir: keyof typeof keysRef.current) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      keysRef.current[dir] = true;
    },
    onPointerUp: () => {
      keysRef.current[dir] = false;
    },
    onPointerLeave: () => {
      keysRef.current[dir] = false;
    },
    onPointerCancel: () => {
      keysRef.current[dir] = false;
    },
  });

  const barBonusCash =
    outcome && heist.source === 'bar_job'
      ? Math.round((outcome.totalLoot * BAR_RETURN_BONUS_MULT) / 10) * 10
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/90 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Schachtraub Minispiel"
    >
      <div className="w-full max-w-md bg-[#000000] border-4 border-[#EDF171] flex flex-col">
        {/* Header */}
        <div className="bg-[#2E2C9B] border-b-2 border-[#EDF171] px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-c64 text-[11px] sm:text-xs text-[#EDF171] truncate">
              SCHACHTRAUB · {heist.title}
            </div>
            <div className="font-term text-[11px] text-[#75CEC8]">
              Stufe: {diffMeta.label} (
              {difficulty === 'easy' ? '33%' : difficulty === 'medium' ? '66%' : '100%'})
              {hasSafecracker ? ' · Safeknacker +1 Halt' : ''}
              {hasScanner ? ' · Scanner' : ''}
            </div>
          </div>
          {!outcome && (
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onCancel();
              }}
              className="min-h-[40px] min-w-[40px] px-2 bg-black border border-[#75CEC8] text-[#75CEC8] hover:bg-[#75CEC8] hover:text-black font-c64 text-xs cursor-pointer"
              title="Abbrechen"
            >
              ✕
            </button>
          )}
        </div>

        {/* HUD */}
        <div className="grid grid-cols-4 gap-1 bg-[#121226] border-b border-[#2E2C9B] px-2 py-2 text-center font-term text-[11px] tabular-nums">
          <div>
            <div className="text-[9px] text-[#B2B2B2] uppercase">Phase</div>
            <div
              className={`font-bold ${
                hud.phase === 'ascent' ? 'text-[#A9FF9F]' : 'text-[#EDF171]'
              }`}
            >
              {hud.phase === 'ascent' ? '▲ FLUCHT' : '▼ RUNTER'}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#B2B2B2] uppercase">Zeit</div>
            <div className={`font-bold ${hud.timeLeft <= 10 ? 'text-[#C46C71]' : 'text-white'}`}>
              {hud.timeLeft}s
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#B2B2B2] uppercase">Halt</div>
            <div className="font-bold text-[#C46C71]">
              {'♥'.repeat(Math.max(0, hud.shields))}
              {'·'.repeat(Math.max(0, maxShields - hud.shields))}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-[#B2B2B2] uppercase">Extra</div>
            <div className="font-bold text-[#A9FF9F]">+{formatMoney(hud.bonusLoot)}</div>
          </div>
        </div>

        {/* Canvas oder Ergebnis */}
        <div className="p-3 flex flex-col items-center gap-3">
          {!outcome ? (
            <>
              <div className="w-full max-w-[300px] border-2 border-[#706DEB] bg-black relative">
                <canvas
                  ref={canvasRef}
                  width={VIEW_W}
                  height={VIEW_H}
                  className="w-full h-auto block pixelated"
                />
                <div className="absolute top-1 left-1.5 bg-black/75 px-1.5 py-0.5 font-term text-[10px] text-[#75CEC8] tabular-nums">
                  Tiefe {hud.depthPct}%
                </div>
              </div>

              {/* Touch-Steuerung (Mobile-First >= 44px) */}
              <div className="w-full max-w-[300px] grid grid-cols-3 gap-1.5 select-none touch-none">
                <div />
                <button
                  type="button"
                  {...bindTouch('up')}
                  className="min-h-[48px] bg-[#1A1A3A] active:bg-[#EDF171] active:text-black border border-[#706DEB] text-white font-c64 text-xs cursor-pointer"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  {...bindTouch('left')}
                  className="min-h-[48px] bg-[#1A1A3A] active:bg-[#EDF171] active:text-black border border-[#706DEB] text-white font-c64 text-xs cursor-pointer"
                >
                  ◀
                </button>
                <button
                  type="button"
                  {...bindTouch('down')}
                  className="min-h-[48px] bg-[#1A1A3A] active:bg-[#EDF171] active:text-black border border-[#706DEB] text-white font-c64 text-xs cursor-pointer"
                >
                  ▼
                </button>
                <button
                  type="button"
                  {...bindTouch('right')}
                  className="min-h-[48px] bg-[#1A1A3A] active:bg-[#EDF171] active:text-black border border-[#706DEB] text-white font-c64 text-xs cursor-pointer"
                >
                  ▶
                </button>
              </div>

              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#2E2C9B]">
                <span className="font-term text-[10px] text-[#B2B2B2]">
                  Steuerung: WASD / Pfeile / Buttons
                </span>
                <button
                  type="button"
                  onClick={handleAutoResolve}
                  className="min-h-[44px] px-3 py-1.5 bg-[#121226] hover:bg-[#2E2C9B] border border-[#75CEC8] text-[#75CEC8] font-term text-xs font-semibold cursor-pointer"
                >
                  Auto-Wertung ({Math.round(autoChance * 100)}%)
                </button>
              </div>
            </>
          ) : (
            <div className="w-full bg-[#121226] border-2 border-[#706DEB] p-4 flex flex-col gap-3 text-center">
              <div
                className={`font-c64 text-sm ${
                  outcome.success ? 'text-[#A9FF9F]' : 'text-[#C46C71]'
                }`}
              >
                {outcome.success ? '★ SCHACHTRAUB GELUNGEN!' : '⚠ ALARM IM SCHACHT!'}
              </div>
              <div className="font-term text-xs text-white leading-relaxed">
                {outcome.success ? (
                  <>
                    Du entkommst lautlos über das Dach!
                    <div className="mt-2 text-[#EDF171] font-bold text-sm tabular-nums">
                      Beute: {formatMoney(outcome.totalLoot)} (inkl.{' '}
                      {formatMoney(outcome.bonusLoot)} Nebenbeute) · +{outcome.pointsEarned} Pkt.
                    </div>
                    {outcome.hitsTaken === 0 && !outcome.autoResolved && (
                      <div className="mt-1 text-[#A9FF9F] text-[11px]">
                        ★ Makelloser Lauf (0 Treffer · +40 Bonus-Pkt.)!
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {heist.source === 'bar_job'
                      ? 'Lichtschranke ausgelöst! Du brichst ab (-12 HP, +12% Fahndung). Der Bar-Auftrag bleibt bis Fristablauf offen.'
                      : 'Die Lichtschranke hat Alarm ausgelöst — die Sicherheitswachen stürmen den Schacht!'}
                  </>
                )}
              </div>

              {outcome.success && heist.source === 'bar_job' && heist.pickupBar ? (
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onComplete({ ...outcome, returnToBar: false })}
                    className="w-full min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                  >
                    SOFORT KASSIEREN: {formatMoney(outcome.totalLoot)} (+1 Vertr.)
                  </button>
                  <button
                    type="button"
                    onClick={() => onComplete({ ...outcome, returnToBar: true })}
                    className="w-full min-h-[44px] px-3 py-2 bg-[#0D2310] hover:bg-[#56AC4D] text-[#A9FF9F] hover:text-black font-c64 text-[10px] border border-[#A9FF9F] cursor-pointer"
                  >
                    IN {LOCATIONS[heist.pickupBar].shortName.toUpperCase()} MELDEN (+25%):{' '}
                    {formatMoney(barBonusCash)} (+2 Vertr.)
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onComplete(outcome)}
                  className={`w-full min-h-[46px] px-4 py-2 font-c64 text-[11px] border-2 cursor-pointer ${
                    outcome.success
                      ? 'bg-[#EDF171] hover:bg-white text-black border-white'
                      : 'bg-[#813338] hover:bg-[#C46C71] text-white hover:text-black border-[#C46C71]'
                  }`}
                >
                  {outcome.success
                    ? 'BEUTE EINSTECKEN'
                    : heist.source === 'bar_job'
                    ? 'FLIEHEN'
                    : 'ZUM GEFECHT'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
