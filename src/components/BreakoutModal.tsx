import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import type { BreakoutState } from '../game/types';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface BreakoutResult {
  escaped: boolean;
  bonusCash: number;
  auto: boolean;
  summary: string;
}

interface BreakoutModalProps {
  breakout: BreakoutState;
  hasSafecracker: boolean;
  onComplete: (result: BreakoutResult) => void;
  onCancel: () => void;
}

// 11 cols x 8 rows
// # = wall, . = floor, A = dark alcove (hidden), K = key, $ = cash box, V = vent exit, S = start
const GRID_STR = [
  '###########',
  '#K..#..A.V#',
  '#.#.#.###.#',
  '#A....#...#',
  '###.###.#.#',
  '#.$...A...#',
  '#S#.....#.#',
  '###########',
];

const COLS = 11;
const ROWS = 8;
const TILE = 36;
const W = COLS * TILE;
const H = ROWS * TILE;

interface Guard {
  x: number;
  y: number;
  waypoints: Array<{ x: number; y: number }>;
  wpIdx: number;
  angle: number;
  speed: number;
}

function isWall(col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return true;
  return GRID_STR[row][col] === '#';
}

function tileAt(px: number, py: number): string {
  const c = Math.floor(px / TILE);
  const r = Math.floor(py / TILE);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return '#';
  return GRID_STR[r][c];
}

function normAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (tileAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t) === '#') return false;
  }
  return true;
}

export const BreakoutModal: React.FC<BreakoutModalProps> = ({
  breakout,
  hasSafecracker,
  onComplete,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const diff = breakout.difficulty ?? 'hard';
  const meta = TASK_DIFFICULTY_META[diff];
  const [hasKey, setHasKey] = useState(false);
  const [gotCash, setGotCash] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() => Math.round((hasSafecracker ? 64 : 52) * meta.timeMult));
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [result, setResult] = useState<BreakoutResult | null>(null);
  const [msg, setMsg] = useState(
    'Phase 1: Hol den Zellenschlüssel (K). Versteck dich in dunklen Nischen (A)!'
  );

  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const playerRef = useRef({ x: 1.5 * TILE, y: 6.5 * TILE });
  const stateRef = useRef({ hasKey: false, gotCash: false });
  const guardsRef = useRef<Guard[]>([
    {
      x: 5.5 * TILE,
      y: 3.5 * TILE,
      waypoints: [
        { x: 1.5 * TILE, y: 3.5 * TILE },
        { x: 5.5 * TILE, y: 3.5 * TILE },
        { x: 5.5 * TILE, y: 1.5 * TILE },
        { x: 8.5 * TILE, y: 1.5 * TILE },
        { x: 5.5 * TILE, y: 1.5 * TILE },
      ],
      wpIdx: 0,
      angle: Math.PI,
      speed: 1.15,
    },
    {
      x: 9.5 * TILE,
      y: 5.5 * TILE,
      waypoints: [
        { x: 3.5 * TILE, y: 5.5 * TILE },
        { x: 3.5 * TILE, y: 6.5 * TILE },
        { x: 7.5 * TILE, y: 6.5 * TILE },
        { x: 7.5 * TILE, y: 5.5 * TILE },
        { x: 9.5 * TILE, y: 5.5 * TILE },
        { x: 9.5 * TILE, y: 3.5 * TILE },
      ],
      wpIdx: 0,
      angle: Math.PI,
      speed: 1.05,
    },
  ]);

  const finish = useCallback((res: BreakoutResult) => {
    setResult(res);
    setStatus('done');
    if (res.escaped) sidAudio.safeOpen();
    else sidAudio.jailDoor();
  }, []);

  // Timer
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          finish({
            escaped: false,
            bonusCash: 0,
            auto: false,
            summary: 'Zellencheck! Du wurdest entdeckt — +1 Monat Einzelhaft.',
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, finish]);

  // Keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') { e.preventDefault(); keysRef.current.up = true; }
      if (k === 's' || e.key === 'ArrowDown') { e.preventDefault(); keysRef.current.down = true; }
      if (k === 'a' || e.key === 'ArrowLeft') { e.preventDefault(); keysRef.current.left = true; }
      if (k === 'd' || e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true; }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.up = false;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pSpeed = 2.05;
    const gMult = meta.speedMult * (reduced ? 0.7 : 1);
    const rPad = 9;

    const canWalk = (x: number, y: number) =>
      !isWall(Math.floor((x - rPad) / TILE), Math.floor((y - rPad) / TILE)) &&
      !isWall(Math.floor((x + rPad) / TILE), Math.floor((y - rPad) / TILE)) &&
      !isWall(Math.floor((x - rPad) / TILE), Math.floor((y + rPad) / TILE)) &&
      !isWall(Math.floor((x + rPad) / TILE), Math.floor((y + rPad) / TILE));

    const id = window.setInterval(() => {
      const p = playerRef.current;
      let dx = 0;
      let dy = 0;
      if (keysRef.current.up) dy -= 1;
      if (keysRef.current.down) dy += 1;
      if (keysRef.current.left) dx -= 1;
      if (keysRef.current.right) dx += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const vx = (dx / len) * pSpeed;
        const vy = (dy / len) * pSpeed;
        if (canWalk(p.x + vx, p.y)) p.x += vx;
        if (canWalk(p.x, p.y + vy)) p.y += vy;
      }

      const curTile = tileAt(p.x, p.y);
      const isHidden = curTile === 'A';
      setHidden(isHidden);

      const pickDist = hasSafecracker ? 22 : 15;
      // Key tile at (1, 1)
      if (!stateRef.current.hasKey && Math.hypot(p.x - 1.5 * TILE, p.y - 1.5 * TILE) < pickDist) {
        stateRef.current.hasKey = true;
        setHasKey(true);
        sidAudio.lockClick();
        setMsg('Phase 2: Schlüssel gesichert! Jetzt zum Lüftungsschacht (V) oben rechts!');
      }
      // Cash box at (2, 5)
      if (!stateRef.current.gotCash && Math.hypot(p.x - 2.5 * TILE, p.y - 5.5 * TILE) < pickDist) {
        stateRef.current.gotCash = true;
        setGotCash(true);
        sidAudio.cash();
        setMsg('Wächter-Kasse geplündert: +$280 Bonus bei Flucht!');
      }
      // Vent exit at (9, 1)
      if (stateRef.current.hasKey && Math.hypot(p.x - 9.5 * TILE, p.y - 1.5 * TILE) < 16) {
        const bonus = stateRef.current.gotCash ? scaleReward(280, diff, 10) : 0;
        finish({
          escaped: true,
          bonusCash: bonus,
          auto: false,
          summary: `AUSBRUCH GELUNGEN (${meta.label} ${meta.rewardPct})! Frei in Chicago${bonus > 0 ? ` (+$${bonus} Beute)` : ''}.`,
        });
        return;
      }

      // Move guards & detect
      for (const g of guardsRef.current) {
        const wp = g.waypoints[g.wpIdx];
        const gx = wp.x - g.x;
        const gy = wp.y - g.y;
        const dist = Math.hypot(gx, gy);
        if (dist < 3) {
          g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
        } else {
          g.x += (gx / dist) * g.speed * gMult;
          g.y += (gy / dist) * g.speed * gMult;
          g.angle = Math.atan2(gy, gx);
        }

        if (!isHidden) {
          const pd = Math.hypot(p.x - g.x, p.y - g.y);
          if (pd < 18) {
            finish({
              escaped: false,
              bonusCash: 0,
              auto: false,
              summary: 'ERWISCHT! Ein Wächter hat dich gestellt (+1 Monat Haft).',
            });
            return;
          }
          if (pd < 98) {
            const toP = Math.atan2(p.y - g.y, p.x - g.x);
            if (Math.abs(normAngle(toP - g.angle)) < 0.44 && hasLineOfSight(g.x, g.y, p.x, p.y)) {
              finish({
                escaped: false,
                bonusCash: 0,
                auto: false,
                summary: 'ALARM! Im Lichtkegel der Wache entdeckt (+1 Monat Haft).',
              });
              return;
            }
          }
        }
      }

      // Render
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const ch = GRID_STR[r][col];
          const tx = col * TILE;
          const ty = r * TILE;
          if (ch === '#') {
            ctx.fillStyle = '#3b3c4a';
            ctx.fillRect(tx, ty, TILE, TILE);
            ctx.fillStyle = '#252630';
            ctx.fillRect(tx + 2, ty + 2, TILE - 4, TILE - 4);
          } else if (ch === 'A') {
            ctx.fillStyle = '#0e0f18';
            ctx.fillRect(tx, ty, TILE, TILE);
            ctx.strokeStyle = '#3b4a66';
            ctx.strokeRect(tx + 3, ty + 3, TILE - 6, TILE - 6);
            ctx.fillStyle = '#52688f';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('A', tx + TILE / 2, ty + TILE / 2 + 3);
          } else {
            ctx.fillStyle = '#1d1e28';
            ctx.fillRect(tx, ty, TILE, TILE);
            ctx.fillStyle = '#242632';
            ctx.fillRect(tx + 1, ty + 1, TILE - 2, TILE - 2);
          }
        }
      }

      // Key
      if (!stateRef.current.hasKey) {
        ctx.fillStyle = C64.yellow;
        ctx.fillRect(1.5 * TILE - 7, 1.5 * TILE - 7, 14, 14);
        ctx.fillStyle = C64.black;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('K', 1.5 * TILE, 1.5 * TILE + 4);
      }

      // Optional cash box
      if (!stateRef.current.gotCash) {
        ctx.fillStyle = C64.lightGreen;
        ctx.fillRect(2.5 * TILE - 6, 5.5 * TILE - 6, 12, 12);
        ctx.fillStyle = C64.black;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('$', 2.5 * TILE, 5.5 * TILE + 3);
      }

      // Vent exit
      ctx.fillStyle = stateRef.current.hasKey ? C64.lightGreen : C64.darkGrey;
      ctx.fillRect(9.5 * TILE - 11, 1.5 * TILE - 11, 22, 22);
      ctx.fillStyle = C64.black;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('V', 9.5 * TILE, 1.5 * TILE + 4);

      // Guard cones & guards
      for (const g of guardsRef.current) {
        ctx.fillStyle = 'rgba(237, 241, 113, 0.22)';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.arc(g.x, g.y, 92, g.angle - 0.42, g.angle + 0.42);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = C64.red;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C64.white;
        ctx.fillRect(g.x - 4, g.y - 9, 8, 4);
      }

      // Player
      ctx.fillStyle = isHidden ? '#5b6c88' : C64.orange;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C64.white;
      ctx.fillRect(p.x - 5, p.y - 2, 10, 2);
      ctx.fillRect(p.x - 5, p.y + 2, 10, 2);
    }, 30);

    return () => window.clearInterval(id);
  }, [status, hasSafecracker, finish]);

  const handleAuto = useCallback(() => {
    if (status !== 'playing') return;
    const chance = hasSafecracker ? 0.52 : 0.42;
    if (Math.random() < chance) {
      finish({
        escaped: true,
        bonusCash: 0,
        auto: true,
        summary: 'Auto-Ausbruch gelungen! Durch die Wäscherei entkommen.',
      });
    } else {
      finish({
        escaped: false,
        bonusCash: 0,
        auto: true,
        summary: 'Auto-Ausbruch gescheitert! Wächter schnappen dich (+1 Monat Haft).',
      });
    }
  }, [status, hasSafecracker, finish]);

  const hold = (dir: 'up' | 'down' | 'left' | 'right', on: boolean) => {
    keysRef.current[dir] = on;
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center bg-black/85 p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4">
      <div className="w-full max-w-lg border-4 border-[#B86962] bg-[#16151E] text-[#F1F5F9] shadow-[8px_8px_0_#000]">
        <div className="flex items-center justify-between border-b-4 border-[#B86962] bg-[#4A2024] px-3 py-2">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              JOLIET BREAKOUT
            </div>
            <div className="font-term text-[11px] text-[#E6B8B3]">
              Reststrafe: {breakout.jailTurns} Mon. | {hasKey ? 'SCHLÜSSEL: JA' : 'SCHLÜSSEL: NEIN'}
              {gotCash ? ' | +$280' : ''}
            </div>
          </div>
          <div className="text-right font-term text-xs tabular-nums">
            <div className={hidden ? 'text-[#70A4B2]' : 'text-[#EDF171]'}>
              {hidden ? 'VERSTECKT' : 'SICHTBAR'}
            </div>
            <div className={timeLeft <= 12 ? 'text-[#B86962]' : 'text-[#9AD284]'}>
              ZEIT: {timeLeft}s
            </div>
          </div>
        </div>

        <div className="space-y-2.5 p-3">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="mx-auto block w-full max-w-[396px] border-2 border-[#626262] [image-rendering:pixelated]"
          />

          <div className="border border-[#626262] bg-[#0C0C12] px-2 py-1 text-center font-term text-[11px] text-[#EDF171]">
            {result ? result.summary : msg}
          </div>

          {status === 'playing' ? (
            <div className="flex items-center justify-between gap-3">
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onPointerDown={() => hold('up', true)}
                  onPointerUp={() => hold('up', false)}
                  onPointerLeave={() => hold('up', false)}
                  className="h-11 w-11 border-2 border-[#B86962] bg-[#2B1A1D] font-c64 text-xs active:bg-[#5E2C31]"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => hold('left', true)}
                  onPointerUp={() => hold('left', false)}
                  onPointerLeave={() => hold('left', false)}
                  className="h-11 w-11 border-2 border-[#B86962] bg-[#2B1A1D] font-c64 text-xs active:bg-[#5E2C31]"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onPointerDown={() => hold('down', true)}
                  onPointerUp={() => hold('down', false)}
                  onPointerLeave={() => hold('down', false)}
                  className="h-11 w-11 border-2 border-[#B86962] bg-[#2B1A1D] font-c64 text-xs active:bg-[#5E2C31]"
                >
                  ▼
                </button>
                <button
                  type="button"
                  onPointerDown={() => hold('right', true)}
                  onPointerUp={() => hold('right', false)}
                  onPointerLeave={() => hold('right', false)}
                  className="h-11 w-11 border-2 border-[#B86962] bg-[#2B1A1D] font-c64 text-xs active:bg-[#5E2C31]"
                >
                  ▶
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-1.5">
                <div className="font-term text-[10px] text-[#ADADAD]">
                  K = Schlüssel | A = Nische (unsichtbar) | $ = $280 | V = Ausgang
                </div>
                <button
                  type="button"
                  onClick={handleAuto}
                  className="min-h-[44px] border-2 border-[#EDF171] bg-[#362819] font-term text-xs font-bold text-[#EDF171]"
                >
                  AUTO-WERTUNG ({hasSafecracker ? '52%' : '42%'})
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] border-2 border-[#626262] bg-[#1E1E26] font-term text-xs text-[#ADADAD]"
                >
                  IN ZELLE BLEIBEN
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => result && onComplete(result)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#4A2024] py-2 font-c64 text-xs text-[#EDF171]"
            >
              WEITER
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
