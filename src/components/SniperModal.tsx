import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import type { SniperState } from '../game/types';
import { TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface SniperResult {
  hitMayor: boolean;
  auto: boolean;
  summary: string;
}

interface SniperModalProps {
  sniper: SniperState;
  hasArmory: boolean;
  onComplete: (result: SniperResult) => void;
  onCancel: () => void;
}

const W = 380;
const H = 240;

export const SniperModal: React.FC<SniperModalProps> = ({
  sniper,
  hasArmory,
  onComplete,
  onCancel,
}) => {
  const diff = sniper.difficulty ?? 'hard';
  const meta = TASK_DIFFICULTY_META[diff];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shotsLeft, setShotsLeft] = useState(2);
  const [windMph] = useState(() => {
    const mag = Math.floor(Math.random() * 14) + 5;
    return Math.random() < 0.5 ? -mag : mag;
  });
  const [holdingBreath, setHoldingBreath] = useState(false);
  const [breathEnergy, setBreathEnergy] = useState(100);
  const [flashTicks, setFlashTicks] = useState(0);
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [result, setResult] = useState<SniperResult | null>(null);
  const [msg, setMsg] = useState(
    'Kompensiere den Seitenwind! Warte auf eine Lücke zwischen den Bodyguards.'
  );

  const aimRef = useRef({ x: W / 2, y: 128 });
  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const breathRef = useRef(false);
  const breathEnergyRef = useRef(100);
  const shotsRef = useRef(2);
  const entitiesRef = useRef({
    mayorX: 190,
    mayorDir: 1,
    guard1X: 132,
    guard2X: 248,
    phase: 0,
  });

  const windOffsetPx = windMph * 1.45; // Bullet drifts in wind direction

  useEffect(() => {
    breathRef.current = holdingBreath;
  }, [holdingBreath]);

  const finish = useCallback((res: SniperResult) => {
    setResult(res);
    setStatus('done');
    if (res.hitMayor) sidAudio.rankUp();
    else sidAudio.alarm();
  }, []);

  const fireShot = useCallback(() => {
    if (status !== 'playing' || shotsRef.current <= 0) return;
    sidAudio.sniperShot();
    setFlashTicks(5);

    const ent = entitiesRef.current;
    const swayMult = (hasArmory ? 0.62 : 1) * meta.speedMult * (breathRef.current ? 0.22 : 1);
    const swayX = Math.sin(ent.phase * 1.7) * 14 * swayMult;
    const swayY = Math.cos(ent.phase * 2.3) * 10 * swayMult;

    const impactX = aimRef.current.x + swayX + windOffsetPx;
    const impactY = aimRef.current.y + swayY;

    const hitGuard =
      (Math.abs(impactX - ent.guard1X) < 12 && impactY >= 106 && impactY <= 160) ||
      (Math.abs(impactX - ent.guard2X) < 12 && impactY >= 106 && impactY <= 160);

    const hitRadius = Math.round(13 * meta.zoneMult);
    const hitMayor =
      !hitGuard &&
      Math.abs(impactX - ent.mayorX) < hitRadius &&
      impactY >= 102 &&
      impactY <= 158;

    if (hitMayor) {
      finish({
        hitMayor: true,
        auto: false,
        summary: `VOLLTREFFER! Der Bürgermeister ist ausgeschaltet! (+$${sniper.rewardCash}, +${sniper.rewardPoints} Pkt.)`,
      });
      return;
    }

    const nextShots = shotsRef.current - 1;
    shotsRef.current = nextShots;
    setShotsLeft(nextShots);

    if (nextShots <= 0) {
      finish({
        hitMayor: false,
        auto: false,
        summary: hitGuard
          ? 'Bodyguard getroffen! Die Wachen stürmen dein Versteck!'
          : 'Daneben! Keine Munition mehr — Rathaus-Alarm ausgelöst!',
      });
    } else {
      setMsg(
        hitGuard
          ? 'Bodyguard gestreift! Letzter Schuss — Wind beachten!'
          : 'Daneben! Letzter Schuss — halte den Atem an (SHIFT)!'
      );
    }
  }, [status, hasArmory, windOffsetPx, finish, sniper.rewardCash, sniper.rewardPoints]);

  // Keyboard controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') { e.preventDefault(); keysRef.current.up = true; }
      if (k === 's' || e.key === 'ArrowDown') { e.preventDefault(); keysRef.current.down = true; }
      if (k === 'a' || e.key === 'ArrowLeft') { e.preventDefault(); keysRef.current.left = true; }
      if (k === 'd' || e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true; }
      if (e.key === 'Shift') setHoldingBreath(true);
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        fireShot();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.up = false;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.right = false;
      if (e.key === 'Shift') setHoldingBreath(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [fireShot]);

  // Loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hbTick = 0;

    const id = window.setInterval(() => {
      const ent = entitiesRef.current;
      ent.phase += reduced ? 0.045 : 0.075;

      // Move aim via keys
      const a = aimRef.current;
      const move = 2.6;
      if (keysRef.current.up) a.y = Math.max(60, a.y - move);
      if (keysRef.current.down) a.y = Math.min(185, a.y + move);
      if (keysRef.current.left) a.x = Math.max(40, a.x - move);
      if (keysRef.current.right) a.x = Math.min(W - 40, a.x + move);

      // Breath energy
      if (breathRef.current) {
        breathEnergyRef.current = Math.max(0, breathEnergyRef.current - 1.45);
        if (breathEnergyRef.current <= 0) {
          breathRef.current = false;
          setHoldingBreath(false);
        }
        hbTick++;
        if (hbTick % 22 === 0) sidAudio.heartbeat();
      } else {
        breathEnergyRef.current = Math.min(100, breathEnergyRef.current + 0.55);
      }
      setBreathEnergy(Math.round(breathEnergyRef.current));
      setFlashTicks((f) => (f > 0 ? f - 1 : 0));

      // Move mayor & guards
      ent.mayorX += ent.mayorDir * meta.speedMult * (reduced ? 0.55 : 0.9);
      if (ent.mayorX < 84 || ent.mayorX > W - 84) ent.mayorDir *= -1;
      ent.guard1X = ent.mayorX - 38 + Math.sin(ent.phase * 1.1) * 26;
      ent.guard2X = ent.mayorX + 38 + Math.cos(ent.phase * 0.95) * 26;

      // Render canvas
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      // Night sky
      ctx.fillStyle = '#0c0d1f';
      ctx.fillRect(0, 0, W, H);

      // City Hall stone facade
      ctx.fillStyle = '#434554';
      ctx.fillRect(20, 40, W - 40, 180);
      ctx.fillStyle = '#2d2f3b';
      ctx.fillRect(20, 40, W - 40, 14);
      ctx.fillRect(20, 174, W - 40, 46);

      // Warm lit interior hall behind windows
      ctx.fillStyle = '#4d3a1a';
      ctx.fillRect(46, 86, W - 92, 84);
      ctx.fillStyle = '#735726';
      ctx.fillRect(46, 86, W - 92, 18);

      // Pillars between windows
      ctx.fillStyle = '#373947';
      for (const px of [126, 246]) {
        ctx.fillRect(px, 86, 12, 84);
      }

      // Draw Mayor (white suit, top hat, red tie)
      const mx = Math.round(ent.mayorX);
      ctx.fillStyle = C64.white;
      ctx.fillRect(mx - 8, 124, 16, 32);
      ctx.fillStyle = C64.red;
      ctx.fillRect(mx - 2, 126, 4, 14);
      ctx.fillStyle = '#f2c79d';
      ctx.fillRect(mx - 6, 112, 12, 12);
      ctx.fillStyle = C64.black;
      ctx.fillRect(mx - 8, 108, 16, 4);
      ctx.fillRect(mx - 5, 98, 10, 10);

      // Draw Bodyguards (dark suit & fedora)
      for (const gxRaw of [ent.guard1X, ent.guard2X]) {
        const gx = Math.round(gxRaw);
        ctx.fillStyle = '#181a24';
        ctx.fillRect(gx - 9, 122, 18, 36);
        ctx.fillStyle = '#d9b28c';
        ctx.fillRect(gx - 5, 111, 10, 11);
        ctx.fillStyle = '#2f3242';
        ctx.fillRect(gx - 8, 107, 16, 4);
      }

      // Scope sway crosshair
      const swayMult = (hasArmory ? 0.62 : 1) * meta.speedMult * (breathRef.current ? 0.22 : 1);
      const cx = a.x + Math.sin(ent.phase * 1.7) * 14 * swayMult;
      const cy = a.y + Math.cos(ent.phase * 2.3) * 10 * swayMult;

      // Dark vignette mask with circular scope cutout
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(cx, cy, 62, 0, Math.PI * 2, true);
      ctx.fill();
      ctx.restore();

      // Scope ring & crosshairs
      ctx.strokeStyle = C64.black;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(237, 241, 113, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 60, cy);
      ctx.lineTo(cx + 60, cy);
      ctx.moveTo(cx, cy - 60);
      ctx.lineTo(cx, cy + 60);
      ctx.stroke();

      // Subtle red dot showing center
      ctx.fillStyle = C64.red;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);

      // Muzzle flash
      if (flashTicks > 0) {
        ctx.fillStyle = 'rgba(255, 250, 200, 0.55)';
        ctx.fillRect(0, 0, W, H);
      }
    }, 30);

    return () => window.clearInterval(id);
  }, [status, hasArmory, flashTicks]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (status !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * W;
    const ry = ((e.clientY - rect.top) / rect.height) * H;
    aimRef.current = {
      x: Math.max(36, Math.min(W - 36, rx)),
      y: Math.max(58, Math.min(188, ry)),
    };
  };

  const handleAuto = () => {
    if (status !== 'playing') return;
    const chance = hasArmory ? 0.68 : 0.54;
    if (Math.random() < chance) {
      finish({
        hitMayor: true,
        auto: true,
        summary: `Auto-Attentat: SAUBERER TREFFER! Bürgermeister ausgeschaltet!`,
      });
    } else {
      finish({
        hitMayor: false,
        auto: true,
        summary: 'Auto-Attentat: Fehlschuss! Die Rathaus-Wachen greifen an!',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center bg-black/90 p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4">
      <div className="w-full max-w-lg border-4 border-[#EDF171] bg-[#12121A] text-[#F1F5F9] shadow-[8px_8px_0_#000]">
        <div className="flex items-center justify-between border-b-4 border-[#EDF171] bg-[#2D2614] px-3 py-2">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              RATHAUS-ATTENTAT
            </div>
            <div className="font-term text-[11px] text-[#E6D99C]">
              Ziel: Bürgermeister (weißer Anzug + Zylinder)
            </div>
          </div>
          <div className="text-right font-term text-xs tabular-nums">
            <div className="text-[#9AD284]">SCHÜSSE: {shotsLeft}/2</div>
            <div className="text-[#70A4B2]">
              WIND: {windMph > 0 ? `→ +${windMph}` : `← ${windMph}`} mph
            </div>
          </div>
        </div>

        <div className="space-y-2.5 p-3">
          {/* Wind & Breath HUD */}
          <div className="flex items-center justify-between gap-3 font-term text-[11px]">
            <span className="text-[#70A4B2]">
              Vorhalt: ziele {windMph > 0 ? 'etwas LINKS' : 'etwas RECHTS'} vom Ziel
            </span>
            <div className="flex items-center gap-1.5">
              <span>ATEM:</span>
              <div className="h-2.5 w-20 border border-[#70A4B2] bg-black">
                <div
                  className="h-full bg-[#70A4B2]"
                  style={{ width: `${breathEnergy}%` }}
                />
              </div>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerMove}
            className="mx-auto block w-full max-w-[380px] cursor-crosshair touch-none border-2 border-[#626262] [image-rendering:pixelated]"
          />

          <div className="border border-[#626262] bg-[#090910] px-2 py-1 text-center font-term text-[11px] text-[#EDF171]">
            {result ? result.summary : msg}
          </div>

          {status === 'playing' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onPointerDown={() => setHoldingBreath(true)}
                  onPointerUp={() => setHoldingBreath(false)}
                  onPointerLeave={() => setHoldingBreath(false)}
                  className={`min-h-[46px] border-2 font-c64 text-[9px] ${
                    holdingBreath
                      ? 'border-[#70A4B2] bg-[#1E3B4D] text-[#EDF171]'
                      : 'border-[#70A4B2] bg-[#12222E] text-[#70A4B2]'
                  }`}
                >
                  {holdingBreath ? 'ATEM ANGEHALTEN...' : 'ATEM HALTEN (SHIFT)'}
                </button>
                <button
                  type="button"
                  onClick={fireShot}
                  className="min-h-[46px] border-2 border-[#EDF171] bg-[#813338] font-c64 text-[10px] text-white hover:bg-[#A64248]"
                >
                  FEUER! (SPACE)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAuto}
                  className="min-h-[44px] border-2 border-[#70A4B2] bg-[#1A2433] font-term text-xs font-bold text-[#70A4B2]"
                >
                  AUTO-WERTUNG ({hasArmory ? '68%' : '54%'})
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] border-2 border-[#626262] bg-[#1A1A22] font-term text-xs text-[#ADADAD]"
                >
                  RÜCKZUG
                </button>
              </div>
              <div className="text-center font-term text-[10px] text-[#ADADAD]">
                Zielen: Maus / Finger ziehen oder WASD {hasArmory ? '| Waffenlager: -38% Schwankung!' : ''}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => result && onComplete(result)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#2D2614] py-2 font-c64 text-xs text-[#EDF171]"
            >
              {result?.hitMayor ? 'FLUCHT STARTEN!' : 'ZUM GEFECHT!'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
