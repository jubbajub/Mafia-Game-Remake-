import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { BoatState } from '../game/types';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface BoatResult {
  success: boolean;
  whiskyWon: number;
  cigarsWon: number;
  bonusPoints: number;
  auto: boolean;
  summary: string;
}

interface BoatModalProps {
  boat: BoatState;
  hasDriver: boolean;
  onComplete: (result: BoatResult) => void;
  onCancel: () => void;
}

interface Reef {
  x: number;
  y: number;
  r: number;
}

interface PatrolBoat {
  x: number;
  y: number;
  baseX: number;
  patrolRange: number;
  speed: number;
  angle: number;
  rotSpeed: number;
  beamLen: number;
  beamHalf: number;
}

interface Crate {
  id: number;
  x: number;
  y: number;
  kind: 'whisky' | 'cigars';
  collected: boolean;
}

const W = 380;
const H = 260;

function buildSector(sector: 1 | 2): {
  reefs: Reef[];
  patrols: PatrolBoat[];
  crates: Crate[];
} {
  if (sector === 1) {
    return {
      reefs: [
        { x: 96, y: 175, r: 18 },
        { x: 268, y: 158, r: 20 },
        { x: 186, y: 102, r: 16 },
        { x: 74, y: 68, r: 15 },
      ],
      patrols: [
        {
          x: 190,
          y: 182,
          baseX: 190,
          patrolRange: 64,
          speed: 0.75,
          angle: 0.2,
          rotSpeed: 0.032,
          beamLen: 86,
          beamHalf: 0.34,
        },
        {
          x: 240,
          y: 78,
          baseX: 230,
          patrolRange: 75,
          speed: -0.9,
          angle: Math.PI,
          rotSpeed: -0.036,
          beamLen: 90,
          beamHalf: 0.34,
        },
      ],
      crates: [
        { id: 1, x: 58, y: 138, kind: 'whisky', collected: false },
        { id: 2, x: 322, y: 112, kind: 'cigars', collected: false },
        { id: 3, x: 152, y: 54, kind: 'whisky', collected: false },
      ],
    };
  }
  return {
    reefs: [
      { x: 120, y: 196, r: 17 },
      { x: 256, y: 192, r: 17 },
      { x: 82, y: 118, r: 19 },
      { x: 204, y: 132, r: 18 },
      { x: 312, y: 118, r: 16 },
    ],
    patrols: [
      {
        x: 188,
        y: 192,
        baseX: 188,
        patrolRange: 48,
        speed: 0.95,
        angle: 0.5,
        rotSpeed: 0.04,
        beamLen: 86,
        beamHalf: 0.33,
      },
      {
        x: 145,
        y: 84,
        baseX: 145,
        patrolRange: 68,
        speed: -1.05,
        angle: 2.1,
        rotSpeed: -0.042,
        beamLen: 92,
        beamHalf: 0.34,
      },
      {
        x: 274,
        y: 66,
        baseX: 274,
        patrolRange: 46,
        speed: 0.85,
        angle: 1.4,
        rotSpeed: 0.038,
        beamLen: 84,
        beamHalf: 0.32,
      },
    ],
    crates: [
      { id: 4, x: 52, y: 170, kind: 'cigars', collected: false },
      { id: 5, x: 328, y: 166, kind: 'whisky', collected: false },
      { id: 6, x: 256, y: 100, kind: 'whisky', collected: false },
    ],
  };
}

function normAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

export const BoatModal: React.FC<BoatModalProps> = ({
  boat,
  hasDriver,
  onComplete,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const diff = boat.difficulty ?? 'hard';
  const meta = TASK_DIFFICULTY_META[diff];
  const [sector, setSector] = useState<1 | 2>(1);
  const [alarm, setAlarm] = useState(0);
  const [engineOff, setEngineOff] = useState(false);
  const [timeLeft, setTimeLeft] = useState(() => Math.round(55 * meta.timeMult));
  const [whiskyBag, setWhiskyBag] = useState(3); // Basis-Ladung
  const [cigarsBag, setCigarsBag] = useState(1);
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [result, setResult] = useState<BoatResult | null>(null);
  const [msg, setMsg] = useState(
    'Weiche den Suchscheinwerfern aus & erreiche den grünen Kai oben!'
  );

  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const playerRef = useRef({ x: W / 2, y: H - 24, angle: -Math.PI / 2 });
  const worldRef = useRef(buildSector(1));
  const engineOffRef = useRef(false);
  const alarmRef = useRef(0);
  const sectorRef = useRef<1 | 2>(1);
  const bagRef = useRef({ whisky: 3, cigars: 1 });
  const pingCoolRef = useRef(0);

  useEffect(() => {
    engineOffRef.current = engineOff;
  }, [engineOff]);

  const finish = useCallback((res: BoatResult) => {
    setResult(res);
    setStatus('done');
    if (res.success) sidAudio.fanfare();
    else sidAudio.siren();
  }, []);

  // Countdown
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          finish({
            success: false,
            whiskyWon: 0,
            cigarsWon: 0,
            bonusPoints: 0,
            auto: false,
            summary: 'Zeit abgelaufen! Küstenwache kesselt das Boot ein — Ladung versenkt.',
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, finish]);

  // Keyboard bindings
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') { e.preventDefault(); keysRef.current.up = true; }
      if (k === 's' || e.key === 'ArrowDown') { e.preventDefault(); keysRef.current.down = true; }
      if (k === 'a' || e.key === 'ArrowLeft') { e.preventDefault(); keysRef.current.left = true; }
      if (k === 'd' || e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true; }
      if (e.key === 'Shift' || e.code === 'Space') {
        e.preventDefault();
        setEngineOff((v) => !v);
      }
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

  // Main game loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moveSpeed = (hasDriver ? 2.55 : 2.15) * (reduced ? 0.85 : 1);
    const coolRate = hasDriver ? 0.55 : 0.38;

    let tick = 0;
    const id = window.setInterval(() => {
      tick++;
      const p = playerRef.current;
      const w = worldRef.current;

      // Move boat if engine on
      if (!engineOffRef.current) {
        let dx = 0;
        let dy = 0;
        if (keysRef.current.up) dy -= 1;
        if (keysRef.current.down) dy += 1;
        if (keysRef.current.left) dx -= 1;
        if (keysRef.current.right) dx += 1;
        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          const nx = Math.max(14, Math.min(W - 14, p.x + (dx / len) * moveSpeed));
          const ny = Math.max(12, Math.min(H - 14, p.y + (dy / len) * moveSpeed));
          p.angle = Math.atan2(dy, dx);

          // Reef collision check
          let hitReef = false;
          for (const r of w.reefs) {
            if (Math.hypot(nx - r.x, ny - r.y) < r.r + 7) {
              hitReef = true;
              break;
            }
          }
          if (!hitReef) {
            p.x = nx;
            p.y = ny;
          } else {
            alarmRef.current = Math.min(100, alarmRef.current + 1.2);
          }
        }
      }

      // Collect crates
      for (const cr of w.crates) {
        if (!cr.collected && Math.hypot(p.x - cr.x, p.y - cr.y) < 16) {
          cr.collected = true;
          sidAudio.cash();
          if (cr.kind === 'whisky') {
            bagRef.current.whisky += 2;
            setWhiskyBag(bagRef.current.whisky);
            setMsg('Kiste geborgen: +2 Whisky!');
          } else {
            bagRef.current.cigars += 2;
            setCigarsBag(bagRef.current.cigars);
            setMsg('Kiste geborgen: +2 Zigarren!');
          }
        }
      }

      // Patrol boats & searchlight detection
      let spotted = false;
      for (const pb of w.patrols) {
        pb.x += pb.speed * meta.speedMult * (reduced ? 0.65 : 1);
        if (Math.abs(pb.x - pb.baseX) > pb.patrolRange) {
          pb.speed *= -1;
        }
        pb.angle += pb.rotSpeed * meta.speedMult * (reduced ? 0.65 : 1);

        const dist = Math.hypot(p.x - pb.x, p.y - pb.y);
        if (dist < pb.beamLen) {
          const toPlayer = Math.atan2(p.y - pb.y, p.x - pb.x);
          const diff = Math.abs(normAngle(toPlayer - pb.angle));
          if (diff <= pb.beamHalf || dist < 17) {
            spotted = true;
          }
        }
      }

      if (spotted) {
        const gain = engineOffRef.current ? 0.52 : 2.15;
        alarmRef.current = Math.min(100, alarmRef.current + gain);
        if (pingCoolRef.current <= 0) {
          sidAudio.sonarPing();
          pingCoolRef.current = 14;
        }
      } else {
        alarmRef.current = Math.max(0, alarmRef.current - coolRate);
      }
      if (pingCoolRef.current > 0) pingCoolRef.current--;
      setAlarm(Math.round(alarmRef.current));

      if (alarmRef.current >= 100) {
        finish({
          success: false,
          whiskyWon: 0,
          cigarsWon: 0,
          bonusPoints: 0,
          auto: false,
          summary: 'ENTDECKT! Küstenwache stoppt das Boot — Ladung beschlagnahmt (+22 Fahndung).',
        });
        return;
      }

      // Check exit dock at top center
      if (p.y <= 22 && p.x >= W / 2 - 54 && p.x <= W / 2 + 54) {
        if (sectorRef.current === 1) {
          sectorRef.current = 2;
          setSector(2);
          worldRef.current = buildSector(2);
          p.x = W / 2;
          p.y = H - 22;
          sidAudio.lockClick();
          setMsg('Sektor 2: Chicago-Kai! Noch dichter an der Küstenwache!');
        } else {
          const wScaled = scaleReward(bagRef.current.whisky, diff);
          const cScaled = Math.round(bagRef.current.cigars * meta.rewardMult);
          const rawPts = 22 + (bagRef.current.whisky + bagRef.current.cigars) * 2;
          const bonusPts = scaleReward(rawPts, diff);
          finish({
            success: true,
            whiskyWon: wScaled,
            cigarsWon: cScaled,
            bonusPoints: bonusPts,
            auto: false,
            summary: `ANLEGESTELLE ERREICHT (${meta.label} ${meta.rewardPct})! +${wScaled} Whisky, +${cScaled} Zigarren, +${bonusPts} Pkt.`,
          });
          return;
        }
      }

      // Render canvas
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      // Water background
      ctx.fillStyle = '#0c1c3b';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#142c57';
      for (let wy = 16; wy < H; wy += 24) {
        const shift = ((tick >> 2) + wy) % 36;
        for (let wx = -36 + shift; wx < W; wx += 48) {
          ctx.fillRect(wx, wy, 18, 2);
        }
      }

      // Goal dock
      ctx.fillStyle = C64.green;
      ctx.fillRect(W / 2 - 54, 0, 108, 16);
      ctx.fillStyle = C64.black;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sectorRef.current === 1 ? 'SEKTOR 2 ▲' : 'CHICAGO KAI ▲', W / 2, 11);

      // Reefs
      for (const r of w.reefs) {
        ctx.fillStyle = '#3d4f63';
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C64.darkGrey;
        ctx.beginPath();
        ctx.arc(r.x - 3, r.y - 3, r.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bonus crates
      for (const cr of w.crates) {
        if (cr.collected) continue;
        ctx.fillStyle = cr.kind === 'whisky' ? C64.orange : C64.yellow;
        ctx.fillRect(cr.x - 7, cr.y - 7, 14, 14);
        ctx.strokeStyle = C64.black;
        ctx.strokeRect(cr.x - 7, cr.y - 7, 14, 14);
        ctx.fillStyle = C64.black;
        ctx.font = 'bold 9px monospace';
        ctx.fillText(cr.kind === 'whisky' ? 'W' : 'Z', cr.x, cr.y + 3);
      }

      // Searchlight cones
      for (const pb of w.patrols) {
        ctx.fillStyle = spotted ? 'rgba(237, 100, 100, 0.28)' : 'rgba(237, 241, 113, 0.24)';
        ctx.beginPath();
        ctx.moveTo(pb.x, pb.y);
        ctx.arc(pb.x, pb.y, pb.beamLen, pb.angle - pb.beamHalf, pb.angle + pb.beamHalf);
        ctx.closePath();
        ctx.fill();

        // Patrol hull
        ctx.fillStyle = C64.white;
        ctx.fillRect(pb.x - 11, pb.y - 6, 22, 12);
        ctx.fillStyle = C64.red;
        ctx.fillRect(pb.x - 4, pb.y - 3, 8, 6);
      }

      // Player boat
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle + Math.PI / 2);
      // Wake if engine on
      if (!engineOffRef.current) {
        ctx.fillStyle = 'rgba(112, 164, 178, 0.45)';
        ctx.fillRect(-4, 9, 8, 6);
      }
      ctx.fillStyle = engineOffRef.current ? '#7B7B7B' : C64.lightGreen;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C64.brown;
      ctx.fillRect(-3, -2, 6, 6);
      ctx.restore();
    }, 32);

    return () => window.clearInterval(id);
  }, [status, hasDriver, finish]);

  const handleAuto = useCallback(() => {
    if (status !== 'playing') return;
    const diffBoost = diff === 'easy' ? 0.14 : diff === 'medium' ? 0.06 : 0;
    const chance = Math.min(0.95, (hasDriver ? 0.82 : 0.68) + diffBoost);
    if (Math.random() < chance) {
      const wWon = scaleReward(4 + Math.floor(Math.random() * 4), diff);
      const cWon = Math.round((1 + Math.floor(Math.random() * 3)) * meta.rewardMult);
      finish({
        success: true,
        whiskyWon: wWon,
        cigarsWon: cWon,
        bonusPoints: scaleReward(20, diff),
        auto: true,
        summary: `Auto-Fahrt gelungen (${meta.label} ${meta.rewardPct})! +${wWon} Whisky, +${cWon} Zigarren.`,
      });
    } else {
      finish({
        success: false,
        whiskyWon: 0,
        cigarsWon: 0,
        bonusPoints: 0,
        auto: true,
        summary: 'Auto-Fahrt gescheitert! Küstenwache fing das Boot ab (+22 Fahndung).',
      });
    }
  }, [status, hasDriver, finish]);

  const holdKey = (dir: 'up' | 'down' | 'left' | 'right', active: boolean) => {
    keysRef.current[dir] = active;
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center bg-black/85 p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4">
      <div className="w-full max-w-lg border-4 border-[#70A4B2] bg-[#0B1528] text-[#F1F5F9] shadow-[8px_8px_0_#000]">
        <div className="flex items-center justify-between border-b-4 border-[#70A4B2] bg-[#162C4E] px-3 py-2">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              LAKE MICHIGAN SCHMUGGEL
            </div>
            <div className="font-term text-[11px] text-[#70A4B2]">
              Boot-Gebühr: {formatMoney(boat.depositCost)} | Sektor {sector}/2
            </div>
          </div>
          <div className="text-right font-term text-xs tabular-nums">
            <div className="text-[#9AD284]">
              W:{whiskyBag} Z:{cigarsBag}
            </div>
            <div className={timeLeft <= 12 ? 'text-[#B86962]' : 'text-[#EDF171]'}>
              ZEIT: {timeLeft}s
            </div>
          </div>
        </div>

        <div className="space-y-2.5 p-3">
          {/* Alarm bar */}
          <div className="space-y-1">
            <div className="flex justify-between font-term text-[11px] tabular-nums">
              <span>ALARM-PEGEL {engineOff ? '(MOTOR AUS — GETARNT)' : '(MOTOR AN)'}</span>
              <span className={alarm >= 65 ? 'text-[#B86962] font-bold' : 'text-[#EDF171]'}>
                {alarm}%
              </span>
            </div>
            <div className="h-3 w-full border border-[#70A4B2] bg-[#060C18]">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${alarm}%`,
                  backgroundColor: alarm >= 70 ? C64.red : alarm >= 35 ? C64.orange : C64.lightGreen,
                }}
              />
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="mx-auto block w-full max-w-[380px] border-2 border-[#70A4B2] [image-rendering:pixelated]"
          />

          <div className="border border-[#3E6375] bg-[#070E1C] px-2 py-1 text-center font-term text-[11px] text-[#EDF171]">
            {result ? result.summary : msg}
          </div>

          {status === 'playing' ? (
            <div className="space-y-2">
              {/* Touch D-Pad + Stealth Toggle */}
              <div className="flex items-center justify-between gap-3">
                <div className="grid grid-cols-3 gap-1">
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => holdKey('up', true)}
                    onPointerUp={() => holdKey('up', false)}
                    onPointerLeave={() => holdKey('up', false)}
                    className="h-11 w-11 border-2 border-[#70A4B2] bg-[#162C4E] font-c64 text-xs active:bg-[#2B528A]"
                  >
                    ▲
                  </button>
                  <div />
                  <button
                    type="button"
                    onPointerDown={() => holdKey('left', true)}
                    onPointerUp={() => holdKey('left', false)}
                    onPointerLeave={() => holdKey('left', false)}
                    className="h-11 w-11 border-2 border-[#70A4B2] bg-[#162C4E] font-c64 text-xs active:bg-[#2B528A]"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => holdKey('down', true)}
                    onPointerUp={() => holdKey('down', false)}
                    onPointerLeave={() => holdKey('down', false)}
                    className="h-11 w-11 border-2 border-[#70A4B2] bg-[#162C4E] font-c64 text-xs active:bg-[#2B528A]"
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => holdKey('right', true)}
                    onPointerUp={() => holdKey('right', false)}
                    onPointerLeave={() => holdKey('right', false)}
                    className="h-11 w-11 border-2 border-[#70A4B2] bg-[#162C4E] font-c64 text-xs active:bg-[#2B528A]"
                  >
                    ▶
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEngineOff((v) => !v)}
                    className={`min-h-[46px] border-2 px-2 py-2 font-c64 text-[9px] ${
                      engineOff
                        ? 'border-[#9AD284] bg-[#2D5930] text-[#EDF171]'
                        : 'border-[#EDF171] bg-[#1E3A5F] text-white'
                    }`}
                  >
                    {engineOff ? 'MOTOR STARTEN (SPACE)' : 'MOTOR AUS / TARNEN'}
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleAuto}
                      className="min-h-[44px] border-2 border-[#70A4B2] bg-[#122238] font-term text-[11px] font-bold text-[#70A4B2]"
                    >
                      AUTO ({hasDriver ? '82%' : '68%'})
                    </button>
                    <button
                      type="button"
                      onClick={onCancel}
                      className="min-h-[44px] border-2 border-[#626262] bg-[#161B26] font-term text-[11px] text-[#ADADAD]"
                    >
                      ABBRUCH
                    </button>
                  </div>
                </div>
              </div>
              <div className="text-center font-term text-[10px] text-[#70A4B2]">
                Steuerung: WASD / Pfeile | SPACE/SHIFT: Motor aus {hasDriver ? '| Fluchtfahrer-Bonus aktiv!' : ''}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => result && onComplete(result)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#162C4E] py-2 font-c64 text-xs text-[#EDF171]"
            >
              WEITER
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
