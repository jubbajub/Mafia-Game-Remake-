import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { SafeCrackState } from '../game/types';

interface SafeCrackModalProps {
  safe: SafeCrackState;
  hasSafecracker: boolean;
  onSuccess: () => void;
  onAlarm: () => void;
}

export const SafeCrackModal: React.FC<SafeCrackModalProps> = ({
  safe,
  hasSafecracker,
  onSuccess,
  onAlarm,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState(1);
  const [triesLeft, setTriesLeft] = useState(3);
  const [targetAngle, setTargetAngle] = useState(() => Math.floor(Math.random() * 280) + 40);
  const angleRef = useRef(0);
  const dirRef = useRef(1);
  const [status, setStatus] = useState<'playing' | 'won' | 'alarm'>('playing');
  const [msg, setMsg] = useState('Drücke RASTEN (SPACE), wenn der Zeiger im gelben Bereich steht!');

  const zoneDeg = Math.min(92, Math.max(28, safe.zoneWidth * 3.1 - (stage - 1) * 5));

  // Animation loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stepDeg = (safe.speed + (stage - 1) * 1.1) * (reduced ? 0.65 : 1);

    const id = window.setInterval(() => {
      angleRef.current = (angleRef.current + dirRef.current * stepDeg + 360) % 360;
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      drawDial(ctx, angleRef.current, targetAngle, zoneDeg, stage, safe.stages, status);
    }, 28);

    return () => window.clearInterval(id);
  }, [status, stage, safe.speed, safe.stages, targetAngle, zoneDeg]);

  const attemptLock = useCallback(() => {
    if (status !== 'playing') return;
    const cur = angleRef.current;
    const rawDiff = Math.abs(cur - targetAngle);
    const diff = Math.min(rawDiff, 360 - rawDiff);

    if (diff <= zoneDeg / 2) {
      if (stage >= safe.stages) {
        sidAudio.safeOpen();
        setStatus('won');
        setMsg(`KLACK! Tresor lautlos geöffnet — ${formatMoney(safe.lootCash)} gesichert!`);
      } else {
        sidAudio.lockClick();
        const nextStage = stage + 1;
        setStage(nextStage);
        dirRef.current *= -1;
        setTargetAngle(Math.floor(Math.random() * 300) + 30);
        setMsg(`Raste ${stage}/${safe.stages} sitzt! Richtung wechselt...`);
      }
    } else {
      const rem = triesLeft - 1;
      setTriesLeft(rem);
      if (rem <= 0) {
        sidAudio.alarm();
        setStatus('alarm');
        setMsg('ALARM AUSGELÖST! Die Wachen stürmen den Tresorraum!');
      } else {
        sidAudio.error();
        setMsg(`Daneben! Noch ${rem} Versuch(e) vor stillem Alarm.`);
      }
    }
  }, [status, targetAngle, zoneDeg, stage, safe.stages, safe.lootCash, triesLeft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (status === 'playing') attemptLock();
        else if (status === 'won') onSuccess();
        else onAlarm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, attemptLock, onSuccess, onAlarm]);

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tresor knacken"
    >
      <div className="w-full max-w-md bg-[#0E0E1A] border-2 border-[#EDF171] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#EDF171] flex items-center justify-between gap-2">
          <span className="font-c64 text-xs text-[#EDF171] truncate">{safe.title}</span>
          <span className="text-xs text-[#75CEC8] shrink-0">
            Raste {stage}/{safe.stages}
          </span>
        </div>

        <div className="p-4 flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-between text-xs bg-black border border-[#4A4A4A] px-3 py-2">
            <span>
              Beute: <strong className="text-[#A9FF9F]">{formatMoney(safe.lootCash)}</strong>
            </span>
            <span>
              Versuche:{' '}
              <strong className={triesLeft === 1 ? 'text-[#C46C71]' : 'text-[#EDF171]'}>
                {triesLeft}/3
              </strong>
            </span>
          </div>

          {hasSafecracker && (
            <div className="w-full text-[11px] text-[#A9FF9F] bg-[#143014] border border-[#56AC4D] px-2.5 py-1 text-center">
              Spezialist „Flinke Finger“ aktiv: +50% breitere Zone &amp; +20% Beute
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={220}
            height={220}
            className="w-52 h-52 bg-black border-2 border-[#706DEB] pixelated"
          />

          <div
            className={`text-xs text-center min-h-[2.25rem] flex items-center justify-center ${
              status === 'won'
                ? 'text-[#A9FF9F] font-bold'
                : status === 'alarm'
                ? 'text-[#C46C71] font-bold'
                : 'text-[#EDF171]'
            }`}
          >
            {msg}
          </div>

          {status === 'playing' ? (
            <button
              type="button"
              onClick={attemptLock}
              className="w-full min-h-[52px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
            >
              RASTEN! (SPACE)
            </button>
          ) : status === 'won' ? (
            <button
              type="button"
              onClick={onSuccess}
              className="w-full min-h-[52px] bg-[#56AC4D] hover:bg-[#A9FF9F] text-black font-c64 text-xs border-2 border-white cursor-pointer"
            >
              TRESOR LEEREN!
            </button>
          ) : (
            <button
              type="button"
              onClick={onAlarm}
              className="w-full min-h-[52px] bg-[#813338] hover:bg-[#C46C71] text-white font-c64 text-xs border-2 border-[#C46C71] cursor-pointer"
            >
              ZU DEN WAFFEN!
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

function drawDial(
  ctx: CanvasRenderingContext2D,
  angleDeg: number,
  targetDeg: number,
  zoneDeg: number,
  stage: number,
  totalStages: number,
  status: 'playing' | 'won' | 'alarm'
) {
  const W = 220;
  const cx = W / 2;
  const cy = W / 2;
  const R = 82;

  ctx.fillStyle = C64.black;
  ctx.fillRect(0, 0, W, W);

  // Stahltür-Rahmen
  ctx.fillStyle = '#1D1D26';
  ctx.fillRect(10, 10, W - 20, W - 20);
  ctx.strokeStyle = C64.midGrey;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, W - 24, W - 24);

  // Äußerer Ring
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = C64.darkGrey;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = C64.lightGrey;
  ctx.stroke();

  // Zielzone (Gelb / Grün)
  const startRad = ((targetDeg - zoneDeg / 2 - 90) * Math.PI) / 180;
  const endRad = ((targetDeg + zoneDeg / 2 - 90) * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, R - 3, startRad, endRad);
  ctx.closePath();
  ctx.fillStyle = status === 'won' ? C64.lightGreen : C64.yellow;
  ctx.fill();

  // Inneres Rad
  ctx.beginPath();
  ctx.arc(cx, cy, R - 24, 0, Math.PI * 2);
  ctx.fillStyle = '#121226';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = C64.lightBlue;
  ctx.stroke();

  // Skala-Striche
  for (let i = 0; i < 12; i++) {
    const rad = ((i * 30 - 90) * Math.PI) / 180;
    ctx.strokeStyle = C64.white;
    ctx.lineWidth = i % 3 === 0 ? 3 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (R - 22), cy + Math.sin(rad) * (R - 22));
    ctx.lineTo(cx + Math.cos(rad) * (R - 14), cy + Math.sin(rad) * (R - 14));
    ctx.stroke();
  }

  // Rotierender Zeiger
  const aRad = ((angleDeg - 90) * Math.PI) / 180;
  ctx.strokeStyle = C64.lightRed;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(aRad) * (R - 4), cy + Math.sin(aRad) * (R - 4));
  ctx.stroke();

  // Nabe
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fillStyle = C64.black;
  ctx.fill();
  ctx.strokeStyle = C64.yellow;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = C64.white;
  ctx.font = 'bold 12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${stage}/${totalStages}`, cx, cy);
}
