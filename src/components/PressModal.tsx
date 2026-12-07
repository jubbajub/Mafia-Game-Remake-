import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { PressState } from '../game/types';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface PressResult {
  fakeEarned: number;
  quality: number;
  grade: 'A' | 'B' | 'C' | 'D';
  auto: boolean;
  summary: string;
}

interface PressModalProps {
  press: PressState;
  hasAccountant: boolean;
  onComplete: (result: PressResult) => void;
  onCancel: () => void;
}

interface GaugeTargets {
  ink: number;
  heat: number;
  align: number;
}

const TOTAL_SHEETS = 3;

function randomTargets(): GaugeTargets {
  return {
    ink: Math.floor(Math.random() * 44) + 28,
    heat: Math.floor(Math.random() * 40) + 28,
    align: Math.floor(Math.random() * 46) + 27,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function gradeFromScore(avgScore: number): {
  grade: 'A' | 'B' | 'C' | 'D';
  mult: number;
  quality: number;
  label: string;
} {
  if (avgScore >= 86) {
    return { grade: 'A', mult: 1.45, quality: 94, label: 'MEISTERDRUCK (+45%)' };
  }
  if (avgScore >= 70) {
    return { grade: 'B', mult: 1.25, quality: 84, label: 'SAUBERE BLÜTEN (+25%)' };
  }
  if (avgScore >= 50) {
    return { grade: 'C', mult: 1.05, quality: 72, label: 'BRAUCHBAR (+5%)' };
  }
  return { grade: 'D', mult: 0.8, quality: 56, label: 'VERWASCHEN (-20%)' };
}

export const PressModal: React.FC<PressModalProps> = ({
  press,
  hasAccountant,
  onComplete,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sheet, setSheet] = useState(1);
  const [scores, setScores] = useState<number[]>([]);
  const [targets, setTargets] = useState<GaugeTargets>(() => randomTargets());
  const [ink, setInk] = useState(50);
  const [heat, setHeat] = useState(48);
  const [align, setAlign] = useState(52);
  const [jamTicks, setJamTicks] = useState(0);
  const [stampAnim, setStampAnim] = useState(0);
  const diff = press.difficulty ?? 'hard';
  const meta = TASK_DIFFICULTY_META[diff];
  const [timeLeft, setTimeLeft] = useState(() => Math.round(42 * meta.timeMult));
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [finalResult, setFinalResult] = useState<PressResult | null>(null);
  const [msg, setMsg] = useState(
    'Halte Tinte, Hitze & Ausrichtung in der Zielzone, dann PRESSEN (SPACE)!'
  );

  const valsRef = useRef({ ink: 50, heat: 48, align: 52 });
  const driftRef = useRef({
    ink: (Math.random() < 0.5 ? -1 : 1) * 0.65,
    heat: 0.58,
    align: (Math.random() < 0.5 ? -1 : 1) * 0.72,
  });

  const zoneHalf = Math.min(26, Math.round((hasAccountant ? 14 : 11) * meta.zoneMult));

  const finishRun = useCallback(
    (allScores: number[], auto = false) => {
      const avg =
        allScores.length > 0
          ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
          : 50;
      const g = gradeFromScore(avg);
      const rawFake = Math.max(200, Math.round((press.baseFake * g.mult) / 10) * 10);
      const fakeEarned = scaleReward(rawFake, diff, 10);
      const res: PressResult = {
        fakeEarned,
        quality: g.quality,
        grade: g.grade,
        auto,
        summary: `Note ${g.grade} (${meta.label} ${meta.rewardPct}) — ${formatMoney(fakeEarned)} Falschgeld (Qualität ${g.quality}%)`,
      };
      setFinalResult(res);
      setStatus('done');
      if (g.grade === 'A' || g.grade === 'B') {
        sidAudio.fanfare();
      } else if (g.grade === 'C') {
        sidAudio.cash();
      } else {
        sidAudio.lossJingle();
      }
    },
    [press.baseFake]
  );

  // Sync ref
  useEffect(() => {
    valsRef.current = { ink, heat, align };
  }, [ink, heat, align]);

  // Countdown timer
  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          const filled = [...scores];
          while (filled.length < TOTAL_SHEETS) filled.push(38);
          finishRun(filled, false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, scores, finishRun]);

  // Drift & animation loop
  useEffect(() => {
    if (status !== 'playing') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speedFactor =
      (hasAccountant ? 0.72 : 1) * (1 + (sheet - 1) * 0.16) * meta.speedMult * (reduced ? 0.65 : 1);

    const id = window.setInterval(() => {
      if (Math.random() < 0.06) {
        driftRef.current.ink = (Math.random() * 1.5 - 0.75) * 1.25;
      }
      if (Math.random() < 0.06) {
        driftRef.current.align = (Math.random() * 1.6 - 0.8) * 1.3;
      }
      if (Math.random() < 0.05) {
        driftRef.current.heat = 0.25 + Math.random() * 0.7;
      }

      setInk((v) => {
        const next = clamp(v + driftRef.current.ink * speedFactor, 2, 98);
        if (next <= 3 || next >= 97) driftRef.current.ink *= -1;
        return next;
      });
      setHeat((v) => {
        const next = clamp(v + driftRef.current.heat * speedFactor, 4, 100);
        if (next >= 95 && jamTicks <= 0) {
          sidAudio.spark();
          setJamTicks(24);
          setMsg('ÜBERHITZT! Papierstau — Walze kühlt ab...');
          return 72;
        }
        return next;
      });
      setAlign((v) => {
        const next = clamp(v + driftRef.current.align * speedFactor, 2, 98);
        if (next <= 3 || next >= 97) driftRef.current.align *= -1;
        return next;
      });
      setJamTicks((j) => (j > 0 ? j - 1 : 0));
      setStampAnim((s) => (s > 0 ? s - 1 : 0));
    }, 55);

    return () => window.clearInterval(id);
  }, [status, hasAccountant, sheet, jamTicks]);

  // Draw 8-bit printing press canvas
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    ctx.fillStyle = '#0f0e1c';
    ctx.fillRect(0, 0, w, h);

    // Brick wall pattern
    ctx.fillStyle = '#1b192e';
    for (let y = 0; y < h; y += 12) {
      for (let x = (y % 24 === 0 ? 0 : 12); x < w; x += 24) {
        ctx.fillRect(x + 1, y + 1, 22, 10);
      }
    }

    // Machine base frame
    ctx.fillStyle = C64.darkGrey;
    ctx.fillRect(42, 74, w - 84, 38);
    ctx.fillStyle = '#7B7B7B';
    ctx.fillRect(46, 78, w - 92, 6);
    ctx.fillStyle = C64.black;
    ctx.fillRect(58, 88, w - 116, 18);

    // Dollar bill sheet on conveyor
    const alignOffset = Math.round(((align - targets.align) / 50) * 18);
    const inkDist = Math.abs(ink - targets.ink);
    const billColor =
      inkDist <= zoneHalf ? C64.lightGreen : ink > targets.ink ? '#2c5e2e' : '#b7d4a8';
    ctx.fillStyle = billColor;
    ctx.fillRect(110 + alignOffset, 70, 140, 20);
    ctx.strokeStyle = C64.black;
    ctx.lineWidth = 2;
    ctx.strokeRect(110 + alignOffset, 70, 140, 20);
    ctx.fillStyle = C64.black;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$ $ 100 $ $', 180 + alignOffset, 84);

    // Upper press head
    const pressY = stampAnim > 0 ? 48 : 20;
    ctx.fillStyle = jamTicks > 0 ? C64.red : C64.lightGrey;
    ctx.fillRect(92, pressY, 176, 22);
    ctx.fillStyle = C64.darkGrey;
    ctx.fillRect(102, pressY + 18, 156, 6);
    // Piston rod
    ctx.fillStyle = '#7B7B7B';
    ctx.fillRect(168, 0, 24, pressY);

    // Side rails
    ctx.fillStyle = C64.brown;
    ctx.fillRect(68, 10, 14, 98);
    ctx.fillRect(w - 82, 10, 14, 98);

    // Steam if hot
    if (heat > 78 || jamTicks > 0) {
      ctx.fillStyle = jamTicks > 0 ? C64.orange : C64.white;
      const t = Date.now() / 120;
      for (let i = 0; i < 4; i++) {
        const sx = 98 + i * 50 + Math.sin(t + i) * 5;
        const sy = 14 + ((i * 7 + Math.floor(t * 2)) % 14);
        ctx.fillRect(sx, sy, 8, 6);
      }
    }

    // Sheet progress LEDs
    for (let i = 0; i < TOTAL_SHEETS; i++) {
      const done = i < scores.length;
      const active = i === scores.length && status === 'playing';
      ctx.fillStyle = done
        ? scores[i] >= 75
          ? C64.lightGreen
          : C64.yellow
        : active
        ? C64.cyan
        : C64.darkGrey;
      ctx.fillRect(14 + i * 16, 12, 11, 11);
    }
  }, [ink, heat, align, targets, zoneHalf, stampAnim, jamTicks, scores, status]);

  const adjust = useCallback((key: 'ink' | 'heat' | 'align', delta: number) => {
    if (status !== 'playing' || jamTicks > 0) return;
    sidAudio.rouletteTick();
    if (key === 'ink') setInk((v) => clamp(v + delta, 0, 100));
    if (key === 'heat') setHeat((v) => clamp(v + delta, 0, 100));
    if (key === 'align') setAlign((v) => clamp(v + delta, 0, 100));
  }, [status, jamTicks]);

  const handleStamp = useCallback(() => {
    if (status !== 'playing' || jamTicks > 0) return;
    sidAudio.pressStamp();
    setStampAnim(7);

    const v = valsRef.current;
    const scoreAxis = (val: number, target: number) => {
      const diff = Math.abs(val - target);
      if (diff <= zoneHalf * 0.45) return 100;
      if (diff <= zoneHalf) return Math.round(92 - (diff / zoneHalf) * 14);
      return Math.max(15, Math.round(74 - (diff - zoneHalf) * 1.9));
    };

    const sInk = scoreAxis(v.ink, targets.ink);
    const sHeat = scoreAxis(v.heat, targets.heat);
    const sAlign = scoreAxis(v.align, targets.align);
    const sheetScore = Math.round((sInk + sHeat + sAlign) / 3);

    const nextScores = [...scores, sheetScore];
    setScores(nextScores);

    if (nextScores.length >= TOTAL_SHEETS) {
      finishRun(nextScores, false);
    } else {
      const qualityWord =
        sheetScore >= 86 ? 'PERFEKT!' : sheetScore >= 70 ? 'GUT!' : sheetScore >= 50 ? 'OKAY' : 'UNSAUBER!';
      setMsg(`Bogen ${sheet}: ${sheetScore}% (${qualityWord}) — Nächste Zielwerte aktiv.`);
      setSheet((s) => s + 1);
      setTargets(randomTargets());
    }
  }, [status, jamTicks, zoneHalf, targets, scores, sheet, finishRun]);

  const handleAuto = useCallback(() => {
    if (status !== 'playing') return;
    const bonus = hasAccountant ? 12 : 0;
    const autoScores = [0, 1, 2].map(() =>
      clamp(Math.floor(Math.random() * 38) + 48 + bonus, 35, 96)
    );
    setScores(autoScores);
    finishRun(autoScores, true);
  }, [status, hasAccountant, finishRun]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'q') adjust('ink', 9);
      else if (k === 'a') adjust('ink', -9);
      else if (k === 'w') adjust('heat', 9);
      else if (k === 's') adjust('heat', -9);
      else if (k === 'e') adjust('align', 9);
      else if (k === 'd') adjust('align', -9);
      else if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleStamp();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, adjust, handleStamp]);

  const gauges: Array<{
    key: 'ink' | 'heat' | 'align';
    label: string;
    keys: string;
    val: number;
    target: number;
    barColor: string;
  }> = [
    { key: 'ink', label: 'TINTE', keys: 'A / Q', val: ink, target: targets.ink, barColor: C64.lightGreen },
    { key: 'heat', label: 'HITZE', keys: 'S / W', val: heat, target: targets.heat, barColor: heat > 82 ? C64.red : C64.orange },
    { key: 'align', label: 'PLATTE', keys: 'D / E', val: align, target: targets.align, barColor: C64.cyan },
  ];

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center bg-black/85 p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4">
      <div className="w-full max-w-lg border-4 border-[#6C5EB5] bg-[#141226] text-[#F1F5F9] shadow-[8px_8px_0_#000]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-4 border-[#6C5EB5] bg-[#352879] px-3 py-2">
          <div>
            <div className="font-c64 text-[11px] sm:text-xs text-[#EDF171]">
              BLÜTEN-PRESSE 1930
            </div>
            <div className="font-term text-[11px] text-[#70A4B2]">
              Einsatz: {formatMoney(press.cost)} | Basis: {formatMoney(press.baseFake)}
            </div>
          </div>
          <div className="text-right font-term text-xs tabular-nums">
            <div className="text-[#EDF171]">BOGEN {Math.min(sheet, TOTAL_SHEETS)}/{TOTAL_SHEETS}</div>
            <div className={timeLeft <= 10 ? 'text-[#B86962]' : 'text-[#9AD284]'}>
              ZEIT: {timeLeft}s
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-3 p-3 sm:p-4">
          <canvas
            ref={canvasRef}
            width={360}
            height={118}
            className="mx-auto block w-full max-w-[360px] border-2 border-[#4A4778] [image-rendering:pixelated]"
          />

          <div className="border-2 border-[#4A4778] bg-[#0B0A16] px-2.5 py-1.5 text-center font-term text-xs text-[#EDF171]">
            {finalResult ? finalResult.summary : msg}
          </div>

          {hasAccountant && (
            <div className="text-center font-term text-[11px] text-[#9AD284]">
              BONUS AKTIV: Buchhalter verlangsamt Regler-Drift &amp; verbreitert Zielzone.
            </div>
          )}

          {/* 3 Gauges */}
          <div className="space-y-2.5">
            {gauges.map((g) => {
              const inZone = Math.abs(g.val - g.target) <= zoneHalf;
              const leftPct = clamp(g.target - zoneHalf, 0, 100);
              const widthPct = clamp(g.target + zoneHalf, 0, 100) - leftPct;
              return (
                <div key={g.key} className="space-y-1">
                  <div className="flex items-center justify-between font-term text-[11px]">
                    <span className="font-bold text-white">
                      {g.label} <span className="text-[#70A4B2]">({g.keys})</span>
                    </span>
                    <span
                      className={`tabular-nums font-bold ${
                        inZone ? 'text-[#9AD284]' : 'text-[#B86962]'
                      }`}
                    >
                      {Math.round(g.val)}% {inZone ? '[OK]' : '[DRIFT]'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={status !== 'playing' || jamTicks > 0}
                      onClick={() => adjust(g.key, -10)}
                      className="flex h-11 w-12 shrink-0 items-center justify-center border-2 border-[#6C5EB5] bg-[#252147] font-c64 text-sm text-white active:bg-[#4A4778] disabled:opacity-40"
                    >
                      -
                    </button>
                    <div className="relative h-7 flex-1 border-2 border-[#6C5EB5] bg-[#090812]">
                      {/* Target zone */}
                      <div
                        className="absolute inset-y-0 border-x-2 border-[#EDF171] bg-[#EDF171]/25"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                      {/* Overheat marker on heat */}
                      {g.key === 'heat' && (
                        <div
                          className="absolute inset-y-0 right-0 bg-[#813338]/60"
                          style={{ width: '8%' }}
                        />
                      )}
                      {/* Pointer */}
                      <div
                        className="absolute inset-y-0 w-2 -translate-x-1/2 border border-black"
                        style={{
                          left: `${g.val}%`,
                          backgroundColor: inZone ? C64.lightGreen : g.barColor,
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={status !== 'playing' || jamTicks > 0}
                      onClick={() => adjust(g.key, 10)}
                      className="flex h-11 w-12 shrink-0 items-center justify-center border-2 border-[#6C5EB5] bg-[#252147] font-c64 text-sm text-white active:bg-[#4A4778] disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Score pills */}
          {scores.length > 0 && (
            <div className="flex justify-center gap-3 font-term text-xs tabular-nums">
              {scores.map((sc, i) => (
                <div
                  key={i}
                  className="border border-[#4A4778] bg-[#1F1C3A] px-2 py-0.5 text-[#EDF171]"
                >
                  B{i + 1}: {sc}%
                </div>
              ))}
            </div>
          )}

          {/* Action buttons */}
          {status === 'playing' ? (
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              <button
                type="button"
                disabled={jamTicks > 0}
                onClick={handleStamp}
                className="min-h-[46px] border-2 border-[#EDF171] bg-[#56AC4D] px-3 py-2 font-c64 text-[10px] text-black hover:bg-[#9AD284] disabled:opacity-40 sm:col-span-2"
              >
                {jamTicks > 0 ? 'STAU — KÜHLT AB...' : 'PRESSEN! (SPACE)'}
              </button>
              <button
                type="button"
                onClick={handleAuto}
                className="min-h-[46px] border-2 border-[#70A4B2] bg-[#1D283A] px-2 py-2 font-term text-xs font-bold text-[#70A4B2] hover:bg-[#293850]"
              >
                AUTO-WERTUNG
              </button>
              {scores.length === 0 && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] border-2 border-[#626262] bg-[#1A1A26] px-2 py-1 font-term text-xs text-[#ADADAD] hover:text-white sm:col-span-3"
                >
                  ABBRECHEN (Kein Geld verloren)
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => finalResult && onComplete(finalResult)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#352879] py-2 font-c64 text-xs text-[#EDF171] hover:bg-[#49389E]"
            >
              BLÜTEN EINSTECKEN
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
