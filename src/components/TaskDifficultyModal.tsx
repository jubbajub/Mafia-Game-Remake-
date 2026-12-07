import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import type { TaskDifficulty } from '../game/types';

export interface DifficultyMeta {
  label: string;
  rewardMult: number;
  rewardPct: string;
  speedMult: number;
  zoneMult: number;
  timeMult: number;
  hint: string;
  border: string;
  bg: string;
  badgeColor: string;
}

export const TASK_DIFFICULTY_META: Record<TaskDifficulty, DifficultyMeta> = {
  easy: {
    label: 'LEICHT',
    rewardMult: 0.33,
    rewardPct: '33%',
    speedMult: 0.7,
    zoneMult: 1.4,
    timeMult: 1.35,
    hint: 'Langsameres Tempo, breitere Zielzonen, +35% Zeit',
    border: 'border-[#9AD284]',
    bg: 'bg-[#142D19] hover:bg-[#214B29]',
    badgeColor: 'text-[#9AD284]',
  },
  medium: {
    label: 'MITTEL',
    rewardMult: 0.66,
    rewardPct: '66%',
    speedMult: 0.88,
    zoneMult: 1.12,
    timeMult: 1.12,
    hint: 'Ausgewogenes Tempo & faire Toleranz',
    border: 'border-[#EDF171]',
    bg: 'bg-[#2E2711] hover:bg-[#493E1A]',
    badgeColor: 'text-[#EDF171]',
  },
  hard: {
    label: 'SCHWER',
    rewardMult: 1.0,
    rewardPct: '100%',
    speedMult: 1.08,
    zoneMult: 0.92,
    timeMult: 0.92,
    hint: 'Volles Tempo & Risiko — voller Gewinn/Beute!',
    border: 'border-[#C46C71]',
    bg: 'bg-[#361418] hover:bg-[#571F26]',
    badgeColor: 'text-[#C46C71]',
  },
};

export function scaleReward(amount: number, difficulty: TaskDifficulty, roundTo = 1): number {
  if (amount <= 0) return 0;
  const raw = amount * TASK_DIFFICULTY_META[difficulty].rewardMult;
  if (roundTo > 1) {
    return Math.max(roundTo, Math.round(raw / roundTo) * roundTo);
  }
  return Math.max(1, Math.round(raw));
}

interface TaskDifficultyModalProps {
  title: string;
  subtitle: string;
  rewardPreview?: string;
  onSelect: (difficulty: TaskDifficulty) => void;
  onCancel?: () => void;
}

export const TaskDifficultyModal: React.FC<TaskDifficultyModalProps> = ({
  title,
  subtitle,
  rewardPreview,
  onSelect,
  onCancel,
}) => {
  const levels: TaskDifficulty[] = ['easy', 'medium', 'hard'];

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/88 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Schwierigkeit wählen: ${title}`}
    >
      <div className="w-full max-w-md border-4 border-[#EDF171] bg-[#10101D] text-white font-term shadow-[8px_8px_0_#000]">
        <div className="border-b-4 border-[#EDF171] bg-[#2E2C9B] px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              SCHWIERIGKEIT WÄHLEN
            </div>
            <div className="text-xs text-white font-semibold mt-1">{title}</div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onCancel();
              }}
              className="min-h-[38px] px-2.5 bg-black border border-white text-xs text-white cursor-pointer shrink-0"
            >
              ✕
            </button>
          )}
        </div>

        <div className="p-4 space-y-3">
          <div className="border border-[#4A4A4A] bg-black px-3 py-2 text-xs text-[#D4D4D8]">
            <div>{subtitle}</div>
            {rewardPreview && (
              <div className="mt-1 text-[#75CEC8] font-semibold">{rewardPreview}</div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {levels.map((lvl, idx) => {
              const meta = TASK_DIFFICULTY_META[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    onSelect(lvl);
                  }}
                  className={`w-full min-h-[60px] text-left border-2 px-3.5 py-3 transition-colors cursor-pointer ${meta.border} ${meta.bg}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-c64 text-[11px] ${meta.badgeColor}`}>
                      {idx + 1}. {meta.label}
                    </span>
                    <span className={`font-c64 text-[10px] tabular-nums ${meta.badgeColor}`}>
                      {meta.rewardPct} ERTRAG
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[#E4E4E7]">{meta.hint}</div>
                </button>
              );
            })}
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onCancel();
              }}
              className="min-h-[44px] w-full border border-[#626262] bg-[#181822] text-xs text-[#B2B2B2] hover:text-white cursor-pointer"
            >
              ABBRECHEN
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
