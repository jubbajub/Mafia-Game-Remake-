import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { ChaseState } from '../game/types';

interface ChaseModalProps {
  chase: ChaseState;
  playerColor: string;
  hasDriver: boolean;
  onEscape: () => void;
  onCaught: () => void;
}

interface Obstacle {
  lane: number; // 0, 1, 2
  y: number;
  kind: 'cop' | 'barrier';
  hit?: boolean;
}

const W = 240;
const H = 260;
const LANE_X = [60, 120, 180];

export const ChaseModal: React.FC<ChaseModalProps> = ({
  chase,
  playerColor,
  hasDriver,
  onEscape,
  onCaught,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const laneRef = useRef(1);
  const shieldsRef = useRef(chase.shields);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const roadOffsetRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const elapsedRef = useRef(0);
  const flashRef = useRef(0);

  const [shields, setShields] = useState(chase.shields);
  const [timeLeft, setTimeLeft] = useState(chase.durationSec);
  const [phase, setPhase] = useState<'running' | 'escaped' | 'caught'>('running');

  const moveLane = (delta: number) => {
    if (phase !== 'running') return;
    const next = Math.max(0, Math.min(2, laneRef.current + delta));
    if (next !== laneRef.current) {
      laneRef.current = next;
      sidAudio.stepMove(true);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'running') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          moveLane(-1);
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          moveLane(1);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (phase === 'escaped') onEscape();
        else onCaught();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (phase !== 'running') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = (4.6 * chase.speedMult) * (reduced ? 0.72 : 1);
    const dtMs = 33;

    const id = window.setInterval(() => {
      elapsedRef.current += dtMs / 1000;
      const rem = Math.max(0, chase.durationSec - elapsedRef.current);
      setTimeLeft(Math.ceil(rem));

      if (rem <= 0) {
        sidAudio.fanfare();
        setPhase('escaped');
        return;
      }

      roadOffsetRef.current = (roadOffsetRef.current + speed * 1.4) % 32;
      spawnTimerRef.current += dtMs;
      if (flashRef.current > 0) flashRef.current -= 1;

      const spawnInterval = Math.max(520, 820 / chase.speedMult);
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        const lane = Math.floor(Math.random() * 3);
        obstaclesRef.current.push({
          lane,
          y: -34,
          kind: Math.random() < 0.55 ? 'cop' : 'barrier',
        });
        // Gelegentlich 2. Spur blockieren (immer 1 Spur frei!)
        if (Math.random() < 0.32) {
          const other = (lane + (Math.random() < 0.5 ? 1 : 2)) % 3;
          obstaclesRef.current.push({
            lane: other,
            y: -34,
            kind: 'barrier',
          });
        }
      }

      // Hindernisse bewegen & Kollision prüfen
      const playerY = H - 52;
      for (const ob of obstaclesRef.current) {
        ob.y += speed;
        if (
          !ob.hit &&
          ob.lane === laneRef.current &&
          ob.y + 24 > playerY &&
          ob.y < playerY + 32
        ) {
          ob.hit = true;
          shieldsRef.current -= 1;
          setShields(Math.max(0, shieldsRef.current));
          flashRef.current = 6;
          sidAudio.crash();
          if (shieldsRef.current <= 0) {
            sidAudio.siren();
            setPhase('caught');
            return;
          }
        }
      }
      obstaclesRef.current = obstaclesRef.current.filter((o) => o.y < H + 40);

      // Rendern
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      drawRoad(
        ctx,
        roadOffsetRef.current,
        laneRef.current,
        playerColor,
        obstaclesRef.current,
        flashRef.current > 0
      );
    }, dtMs);

    return () => window.clearInterval(id);
  }, [phase, chase.durationSec, chase.speedMult, playerColor]);

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chicago Verfolgungsjagd"
    >
      <div className="w-full max-w-md bg-[#0E0E1A] border-2 border-[#75CEC8] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#75CEC8] flex items-center justify-between gap-2">
          <span className="font-c64 text-xs text-[#EDF171]">CHICAGO CHASE!</span>
          <span className="text-xs text-[#75CEC8]">{timeLeft}s bis sicher</span>
        </div>

        <div className="p-4 flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-between text-xs bg-black border border-[#4A4A4A] px-3 py-2">
            <span className="truncate">{chase.reason}</span>
            <span className="shrink-0">
              Panzerung:{' '}
              <strong className={shields <= 1 ? 'text-[#C46C71]' : 'text-[#A9FF9F]'}>
                {'■'.repeat(Math.max(0, shields))}
                {'□'.repeat(Math.max(0, chase.shields - shields))}
              </strong>
            </span>
          </div>

          {hasDriver && (
            <div className="w-full text-[11px] text-[#75CEC8] bg-[#121226] border border-[#706DEB] px-2.5 py-1 text-center">
              Fluchtfahrer „Nitro-Nick“ am Steuer (+1 Schild aktiv!)
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            className="w-60 h-64 bg-black border-2 border-[#706DEB] pixelated"
          />

          {phase === 'running' ? (
            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => moveLane(-1)}
                className="min-h-[54px] bg-[#2E2C9B] active:bg-[#EDF171] active:text-black border-2 border-[#706DEB] flex items-center justify-center gap-2 font-c64 text-[10px] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" /> LINKS
              </button>
              <button
                type="button"
                onClick={() => moveLane(1)}
                className="min-h-[54px] bg-[#2E2C9B] active:bg-[#EDF171] active:text-black border-2 border-[#706DEB] flex items-center justify-center gap-2 font-c64 text-[10px] cursor-pointer"
              >
                RECHTS <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          ) : phase === 'escaped' ? (
            <div className="w-full flex flex-col gap-2 text-center">
              <div className="text-xs text-[#A9FF9F] font-bold">
                ABGEHÄNGT! Die Sirenen verstummen.
                {chase.pendingCash > 0 ? ` Beute ${formatMoney(chase.pendingCash)} gesichert!` : ''}
              </div>
              <button
                type="button"
                onClick={onEscape}
                className="w-full min-h-[50px] bg-[#56AC4D] hover:bg-[#A9FF9F] text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                ENTKOMMEN!
              </button>
            </div>
          ) : (
            <div className="w-full flex flex-col gap-2 text-center">
              <div className="text-xs text-[#C46C71] font-bold">
                CRASH! Die Polizei rammt deinen Wagen und verhaftet dich!
              </div>
              <button
                type="button"
                onClick={onCaught}
                className="w-full min-h-[50px] bg-[#813338] hover:bg-[#C46C71] text-white font-c64 text-xs border-2 border-[#C46C71] cursor-pointer"
              >
                ZUM GERICHT
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function drawRoad(
  ctx: CanvasRenderingContext2D,
  offset: number,
  playerLane: number,
  playerColor: string,
  obstacles: Obstacle[],
  hitFlash: boolean
) {
  // Gehwege / Gebäude links & rechts
  ctx.fillStyle = hitFlash ? C64.red : '#1B1B24';
  ctx.fillRect(0, 0, W, H);

  // Asphalt
  ctx.fillStyle = '#2A2A2E';
  ctx.fillRect(30, 0, W - 60, H);

  // Bordsteine
  ctx.fillStyle = C64.lightGrey;
  ctx.fillRect(28, 0, 4, H);
  ctx.fillRect(W - 32, 0, 4, H);

  // Spur-Markierungen
  ctx.fillStyle = C64.yellow;
  for (let y = -32 + offset; y < H + 32; y += 32) {
    ctx.fillRect(90 - 2, y, 4, 16);
    ctx.fillRect(150 - 2, y, 4, 16);
  }

  // Hindernisse
  const blink = Math.floor(Date.now() / 120) % 2 === 0;
  for (const ob of obstacles) {
    const cx = LANE_X[ob.lane];
    if (ob.kind === 'cop') {
      ctx.fillStyle = C64.black;
      ctx.fillRect(cx - 15, ob.y - 1, 30, 34);
      ctx.fillStyle = C64.blue;
      ctx.fillRect(cx - 13, ob.y + 1, 26, 30);
      ctx.fillStyle = C64.white;
      ctx.fillRect(cx - 10, ob.y + 9, 20, 12);
      // Sirene
      ctx.fillStyle = blink ? C64.lightRed : C64.cyan;
      ctx.fillRect(cx - 5, ob.y + 13, 10, 4);
    } else {
      // Polizei-Straßensperre
      ctx.fillStyle = C64.red;
      ctx.fillRect(cx - 22, ob.y + 6, 44, 12);
      ctx.fillStyle = C64.white;
      ctx.fillRect(cx - 18, ob.y + 6, 8, 12);
      ctx.fillRect(cx - 2, ob.y + 6, 8, 12);
      ctx.fillRect(cx + 14, ob.y + 6, 6, 12);
    }
  }

  // Spieler-Fluchtauto
  const px = LANE_X[playerLane];
  const py = H - 52;
  ctx.fillStyle = C64.black;
  ctx.fillRect(px - 15, py - 1, 30, 36);
  ctx.fillStyle = hitFlash ? C64.white : playerColor;
  ctx.fillRect(px - 13, py + 1, 26, 32);
  ctx.fillStyle = C64.black;
  ctx.fillRect(px - 9, py + 8, 18, 14);
  // Scheinwerfer
  ctx.fillStyle = C64.yellow;
  ctx.fillRect(px - 10, py - 4, 5, 4);
  ctx.fillRect(px + 5, py - 4, 5, 4);
}
