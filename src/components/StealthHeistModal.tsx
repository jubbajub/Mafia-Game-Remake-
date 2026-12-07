import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import type { StealthState } from '../game/types';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface StealthResult {
  reachedVault: boolean;
  camsDisabled: boolean;
  bonusCash: number;
  auto: boolean;
  summary: string;
}

interface StealthHeistModalProps {
  stealth: StealthState;
  hasScanner: boolean;
  hasSafecracker: boolean;
  onComplete: (result: StealthResult) => void;
}

// 11x7 grid: # wall, . floor, B breaker box, $ bonus loot, T vault door, S start
const FLOOR_PLAN = [
  '###########',
  '#B..#..$.T#',
  '#.#.#.###.#',
  '#.........#',
  '#.##.#.##.#',
  '#S...#....#',
  '###########',
];

const COLS = 11;
const ROWS = 7;
const TILE = 36;
const W = COLS * TILE;
const H = ROWS * TILE;

interface Patrol {
  x: number;
  y: number;
  pts: Array<{ x: number; y: number }>;
  idx: number;
  angle: number;
  speed: number;
}

interface Cam {
  x: number;
  y: number;
  baseAngle: number;
  sweep: number;
  phase: number;
  speed: number;
}

function tileAt(px: number, py: number): string {
  const c = Math.floor(px / TILE);
  const r = Math.floor(py / TILE);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return '#';
  return FLOOR_PLAN[r][c];
}

function normAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function hasLos(x1: number, y1: number, x2: number, y2: number): boolean {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (tileAt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t) === '#') return false;
  }
  return true;
}

export const StealthHeistModal: React.FC<StealthHeistModalProps> = ({
  stealth,
  hasScanner,
  hasSafecracker,
  onComplete,
}) => {
  const diff = stealth.difficulty ?? 'hard';
  const meta = TASK_DIFFICULTY_META[diff];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [camsDisabled, setCamsDisabled] = useState(false);
  const [gotLoot, setGotLoot] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() => Math.round(48 * meta.timeMult));
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [result, setResult] = useState<StealthResult | null>(null);
  const [msg, setMsg] = useState(
    'Schleich zum Tresor (T)! Optional: Stromkasten (B) abschalten → leichter Tresor!'
  );

  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const playerRef = useRef({ x: 1.5 * TILE, y: 5.5 * TILE });
  const flagsRef = useRef({ camsOff: false, gotLoot: false });

  const patrolsRef = useRef<Patrol[]>([
    {
      x: 5.5 * TILE,
      y: 3.5 * TILE,
      pts: [
        { x: 1.5 * TILE, y: 3.5 * TILE },
        { x: 9.5 * TILE, y: 3.5 * TILE },
      ],
      idx: 0,
      angle: Math.PI,
      speed: stealth.target === 'bank' ? 1.25 : 1.08,
    },
    {
      x: 6.5 * TILE,
      y: 1.5 * TILE,
      pts: [
        { x: 5.5 * TILE, y: 1.5 * TILE },
        { x: 9.5 * TILE, y: 1.5 * TILE },
        { x: 9.5 * TILE, y: 5.5 * TILE },
        { x: 6.5 * TILE, y: 5.5 * TILE },
        { x: 6.5 * TILE, y: 3.5 * TILE },
        { x: 5.5 * TILE, y: 3.5 * TILE },
      ],
      idx: 1,
      angle: 0,
      speed: stealth.target === 'bank' ? 1.05 : 0.92,
    },
  ]);

  const camsRef = useRef<Cam[]>([
    { x: 3.5 * TILE, y: 1.15 * TILE, baseAngle: Math.PI / 2, sweep: 0.72, phase: 0, speed: 0.036 },
    { x: 8.5 * TILE, y: 5.85 * TILE, baseAngle: -Math.PI / 2, sweep: 0.65, phase: 1.6, speed: 0.04 },
  ]);

  const finish = useCallback((res: StealthResult) => {
    setResult(res);
    setStatus('done');
    if (res.reachedVault) sidAudio.lockClick();
    else sidAudio.alarm();
  }, []);

  // Countdown
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          finish({
            reachedVault: false,
            camsDisabled: flagsRef.current.camsOff,
            bonusCash: 0,
            auto: false,
            summary: 'Wachwechsel! Du wurdest gestellt — Alarm ausgelöst!',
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

  // Game loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pSpeed = 2.15;
    const rPad = 9;
    const canWalk = (x: number, y: number) =>
      tileAt(x - rPad, y - rPad) !== '#' &&
      tileAt(x + rPad, y - rPad) !== '#' &&
      tileAt(x - rPad, y + rPad) !== '#' &&
      tileAt(x + rPad, y + rPad) !== '#';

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

      // Breaker box at (1, 1)
      if (!flagsRef.current.camsOff && Math.hypot(p.x - 1.5 * TILE, p.y - 1.5 * TILE) < 17) {
        flagsRef.current.camsOff = true;
        setCamsDisabled(true);
        sidAudio.powerDown();
        setMsg(
          hasSafecracker
            ? 'STROM AUS! Kameras tot & Tresor-Zielzone massiv erweitert!'
            : 'STROM AUS! Kameras deaktiviert & Tresor-Schloss erleichtert!'
        );
      }

      // Bonus loot at (7, 1)
      if (!flagsRef.current.gotLoot && Math.hypot(p.x - 7.5 * TILE, p.y - 1.5 * TILE) < 16) {
        flagsRef.current.gotLoot = true;
        setGotLoot(true);
        sidAudio.cash();
        setMsg('Handkasse mitgenommen: +$350 Extra-Beute!');
      }

      // Vault door at (9, 1)
      if (Math.hypot(p.x - 9.5 * TILE, p.y - 1.5 * TILE) < 17) {
        const bonus = flagsRef.current.gotLoot ? scaleReward(350, diff, 10) : 0;
        finish({
          reachedVault: true,
          camsDisabled: flagsRef.current.camsOff,
          bonusCash: bonus,
          auto: false,
          summary: `UNENTDECKT AM TRESOR (${meta.label} ${meta.rewardPct})!${
            flagsRef.current.camsOff ? ' (Strom aus: Tresor-Bonus)' : ''
          }${bonus > 0 ? ` +$${bonus} Extra-Beute` : ''}`,
        });
        return;
      }

      // Patrols
      for (const g of patrolsRef.current) {
        const wp = g.pts[g.idx];
        const gx = wp.x - g.x;
        const gy = wp.y - g.y;
        const d = Math.hypot(gx, gy);
        if (d < 3) {
          g.idx = (g.idx + 1) % g.pts.length;
        } else {
          g.x += (gx / d) * g.speed * meta.speedMult * (reduced ? 0.68 : 1);
          g.y += (gy / d) * g.speed * meta.speedMult * (reduced ? 0.68 : 1);
          g.angle = Math.atan2(gy, gx);
        }

        const pd = Math.hypot(p.x - g.x, p.y - g.y);
        if (pd < 16) {
          finish({
            reachedVault: false,
            camsDisabled: flagsRef.current.camsOff,
            bonusCash: 0,
            auto: false,
            summary: 'ENTDECKT! Direkt in eine Wache gelaufen — Schießerei!',
          });
          return;
        }
        if (pd < 86) {
          const toP = Math.atan2(p.y - g.y, p.x - g.x);
          if (Math.abs(normAngle(toP - g.angle)) < 0.4 && hasLos(g.x, g.y, p.x, p.y)) {
            finish({
              reachedVault: false,
              camsDisabled: flagsRef.current.camsOff,
              bonusCash: 0,
              auto: false,
              summary: 'ALARM! Wache hat dich im Lichtkegel gesehen!',
            });
            return;
          }
        }
      }

      // Cameras (if active)
      if (!flagsRef.current.camsOff) {
        for (const cam of camsRef.current) {
          cam.phase += cam.speed * meta.speedMult * (reduced ? 0.65 : 1);
          const ang = cam.baseAngle + Math.sin(cam.phase) * cam.sweep;
          const pd = Math.hypot(p.x - cam.x, p.y - cam.y);
          if (pd < 94) {
            const toP = Math.atan2(p.y - cam.y, p.x - cam.x);
            if (Math.abs(normAngle(toP - ang)) < 0.28 && hasLos(cam.x, cam.y, p.x, p.y)) {
              finish({
                reachedVault: false,
                camsDisabled: false,
                bonusCash: 0,
                auto: false,
                summary: 'KAMERA-ALARM! Sicherheitsdienst rückt an!',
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
          const ch = FLOOR_PLAN[r][col];
          const tx = col * TILE;
          const ty = r * TILE;
          if (ch === '#') {
            ctx.fillStyle = '#2d3247';
            ctx.fillRect(tx, ty, TILE, TILE);
            ctx.fillStyle = '#1b1f2e';
            ctx.fillRect(tx + 2, ty + 2, TILE - 4, TILE - 4);
          } else {
            ctx.fillStyle = flagsRef.current.camsOff ? '#0f121b' : '#191d2b';
            ctx.fillRect(tx, ty, TILE, TILE);
            ctx.fillStyle = flagsRef.current.camsOff ? '#141824' : '#202536';
            ctx.fillRect(tx + 1, ty + 1, TILE - 2, TILE - 2);
          }
        }
      }

      // Scanner bonus: show guard patrol paths
      if (hasScanner) {
        ctx.strokeStyle = 'rgba(112, 164, 178, 0.35)';
        ctx.lineWidth = 2;
        for (const g of patrolsRef.current) {
          ctx.beginPath();
          g.pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Breaker box
      ctx.fillStyle = flagsRef.current.camsOff ? C64.darkGrey : C64.cyan;
      ctx.fillRect(1.5 * TILE - 8, 1.5 * TILE - 8, 16, 16);
      ctx.fillStyle = C64.black;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('B', 1.5 * TILE, 1.5 * TILE + 4);

      // Bonus cash
      if (!flagsRef.current.gotLoot) {
        ctx.fillStyle = C64.lightGreen;
        ctx.fillRect(7.5 * TILE - 7, 1.5 * TILE - 7, 14, 14);
        ctx.fillStyle = C64.black;
        ctx.fillText('$', 7.5 * TILE, 1.5 * TILE + 4);
      }

      // Vault door
      ctx.fillStyle = C64.yellow;
      ctx.fillRect(9.5 * TILE - 11, 1.5 * TILE - 11, 22, 22);
      ctx.fillStyle = C64.black;
      ctx.fillText('T', 9.5 * TILE, 1.5 * TILE + 4);

      // Cameras
      for (const cam of camsRef.current) {
        if (!flagsRef.current.camsOff) {
          const ang = cam.baseAngle + Math.sin(cam.phase) * cam.sweep;
          ctx.fillStyle = 'rgba(232, 93, 93, 0.24)';
          ctx.beginPath();
          ctx.moveTo(cam.x, cam.y);
          ctx.arc(cam.x, cam.y, 92, ang - 0.27, ang + 0.27);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = flagsRef.current.camsOff ? C64.darkGrey : C64.lightRed;
        ctx.fillRect(cam.x - 5, cam.y - 5, 10, 10);
      }

      // Guards
      for (const g of patrolsRef.current) {
        ctx.fillStyle = 'rgba(237, 241, 113, 0.22)';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.arc(g.x, g.y, 84, g.angle - 0.39, g.angle + 0.39);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = C64.red;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      ctx.fillStyle = C64.lightGreen;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C64.black;
      ctx.fillRect(p.x - 4, p.y - 2, 8, 3);
    }, 30);

    return () => window.clearInterval(id);
  }, [status, hasScanner, hasSafecracker, finish]);

  const handleAuto = () => {
    if (status !== 'playing') return;
    const chance = 0.62 + (hasScanner ? 0.14 : 0) + (hasSafecracker ? 0.08 : 0);
    if (Math.random() < chance) {
      const cams = Math.random() < 0.5;
      finish({
        reachedVault: true,
        camsDisabled: cams,
        bonusCash: Math.random() < 0.4 ? 350 : 0,
        auto: true,
        summary: `Auto-Einstieg gelungen! Unentdeckt am Tresor${cams ? ' (Kameras aus)' : ''}.`,
      });
    } else {
      finish({
        reachedVault: false,
        camsDisabled: false,
        bonusCash: 0,
        auto: true,
        summary: 'Auto-Einstieg fehlgeschlagen! Alarm ausgelöst — Wachen greifen an!',
      });
    }
  };

  const hold = (dir: 'up' | 'down' | 'left' | 'right', on: boolean) => {
    keysRef.current[dir] = on;
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center bg-black/88 p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4">
      <div className="w-full max-w-lg border-4 border-[#9AD284] bg-[#101420] text-[#F1F5F9] shadow-[8px_8px_0_#000]">
        <div className="flex items-center justify-between border-b-4 border-[#9AD284] bg-[#193028] px-3 py-2">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              SCHLEICH-EINBRUCH
            </div>
            <div className="font-term text-[11px] text-[#9AD284]">
              {stealth.title} | {camsDisabled ? 'KAMERAS AUS' : 'KAMERAS AKTIV'}
              {gotLoot ? ' | +$350' : ''}
            </div>
          </div>
          <div className="text-right font-term text-xs tabular-nums">
            <div className={timeLeft <= 10 ? 'text-[#B86962]' : 'text-[#EDF171]'}>
              ZEIT: {timeLeft}s
            </div>
          </div>
        </div>

        <div className="space-y-2.5 p-3">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="mx-auto block w-full max-w-[396px] border-2 border-[#4C6B5E] [image-rendering:pixelated]"
          />

          <div className="border border-[#4C6B5E] bg-[#0A0D16] px-2 py-1 text-center font-term text-[11px] text-[#EDF171]">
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
                  className="h-11 w-11 border-2 border-[#9AD284] bg-[#193028] font-c64 text-xs"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => hold('left', true)}
                  onPointerUp={() => hold('left', false)}
                  onPointerLeave={() => hold('left', false)}
                  className="h-11 w-11 border-2 border-[#9AD284] bg-[#193028] font-c64 text-xs"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onPointerDown={() => hold('down', true)}
                  onPointerUp={() => hold('down', false)}
                  onPointerLeave={() => hold('down', false)}
                  className="h-11 w-11 border-2 border-[#9AD284] bg-[#193028] font-c64 text-xs"
                >
                  ▼
                </button>
                <button
                  type="button"
                  onPointerDown={() => hold('right', true)}
                  onPointerUp={() => hold('right', false)}
                  onPointerLeave={() => hold('right', false)}
                  className="h-11 w-11 border-2 border-[#9AD284] bg-[#193028] font-c64 text-xs"
                >
                  ▶
                </button>
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="font-term text-[10px] text-[#ADADAD]">
                  T = Tresor | B = Stromkasten (Kameras aus) | $ = +$350
                  {hasScanner ? ' | Funkscanner: Routen sichtbar!' : ''}
                </div>
                <button
                  type="button"
                  onClick={handleAuto}
                  className="min-h-[46px] border-2 border-[#70A4B2] bg-[#182838] font-term text-xs font-bold text-[#70A4B2]"
                >
                  AUTO-WERTUNG ({Math.round((0.62 + (hasScanner ? 0.14 : 0) + (hasSafecracker ? 0.08 : 0)) * 100)}%)
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => result && onComplete(result)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#193028] py-2 font-c64 text-xs text-[#EDF171]"
            >
              {result?.reachedVault ? 'ZUM TRESOR-MINISPIEL ▶' : 'ALARM — IN DIE SCHIESSEREI!'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
