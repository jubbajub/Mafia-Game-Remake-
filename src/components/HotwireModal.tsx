import React, { useMemo, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import type { HotwireState } from '../game/types';

interface HotwireModalProps {
  hotwire: HotwireState;
  onSuccess: () => void;
  onFail: () => void;
}

const WIRES = [
  { id: 'rot', label: 'ROT', bg: '#C46C71', key: '1' },
  { id: 'gelb', label: 'GELB', bg: '#EDF171', key: '2' },
  { id: 'cyan', label: 'BLAU', bg: '#75CEC8', key: '3' },
  { id: 'gruen', label: 'GRÜN', bg: '#A9FF9F', key: '4' },
];

export const HotwireModal: React.FC<HotwireModalProps> = ({
  hotwire,
  onSuccess,
  onFail,
}) => {
  const diff = hotwire.difficulty ?? 'hard';
  const maxMistakes = diff === 'easy' ? 3 : 2;
  const sequence = useMemo(() => {
    const base = hotwire.approach === 'bribe' ? 3 : 4;
    const len = diff === 'easy' ? Math.max(2, base - 1) : diff === 'hard' ? base + 1 : base;
    const arr: string[] = [];
    for (let i = 0; i < len; i++) {
      arr.push(WIRES[Math.floor(Math.random() * WIRES.length)].id);
    }
    return arr;
  }, [hotwire.approach, diff]);

  const [showing, setShowing] = useState(true);
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [status, setStatus] = useState<'memo' | 'input' | 'won' | 'lost'>('memo');

  const handlePick = (wireId: string) => {
    if (status !== 'input') return;
    if (wireId === sequence[step]) {
      sidAudio.spark();
      const nextStep = step + 1;
      setStep(nextStep);
      if (nextStep >= sequence.length) {
        sidAudio.stepMove(true);
        setStatus('won');
      }
    } else {
      const m = mistakes + 1;
      setMistakes(m);
      if (m >= maxMistakes) {
        sidAudio.alarm();
        setStatus('lost');
      } else {
        sidAudio.error();
        setStep(0);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Auto kurzschließen"
    >
      <div className="w-full max-w-md bg-[#0E0E1A] border-2 border-[#75CEC8] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#75CEC8] flex items-center justify-between">
          <span className="font-c64 text-xs text-[#EDF171]">KURZSCHLIESSEN</span>
          <span className="text-xs text-[#75CEC8]">{hotwire.carName}</span>
        </div>

        <div className="p-4 flex flex-col gap-4 text-center">
          {showing && status === 'memo' ? (
            <>
              <p className="text-xs text-[#B2B2B2]">
                Merke dir die Zündkabel-Reihenfolge ({sequence.length} Kabel):
              </p>
              <div className="flex items-center justify-center gap-2 bg-black border border-[#4A4A4A] p-4">
                {sequence.map((id, i) => {
                  const w = WIRES.find((x) => x.id === id)!;
                  return (
                    <div
                      key={i}
                      className="px-3 py-3 text-black font-c64 text-[10px] border-2 border-white"
                      style={{ backgroundColor: w.bg }}
                    >
                      {w.label}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  sidAudio.keyClick();
                  setShowing(false);
                  setStatus('input');
                }}
                className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                BEREIT — ZÜNDEN!
              </button>
            </>
          ) : status === 'input' ? (
            <>
              <div className="flex justify-between text-xs bg-black border border-[#4A4A4A] px-3 py-2">
                <span>
                  Fortschritt: <strong className="text-[#A9FF9F]">{step}/{sequence.length}</strong>
                </span>
                <span>
                  Fehler: <strong className={mistakes > 0 ? 'text-[#C46C71]' : 'text-white'}>{mistakes}/2</strong>
                </span>
              </div>
              <p className="text-xs text-[#EDF171]">
                Verbinde Kabel #{step + 1} in der richtigen Reihenfolge!
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {WIRES.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => handlePick(w.id)}
                    className="min-h-[54px] text-black font-c64 text-xs border-2 border-white cursor-pointer active:scale-95 transition-transform"
                    style={{ backgroundColor: w.bg }}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </>
          ) : status === 'won' ? (
            <>
              <div className="text-sm font-bold text-[#A9FF9F]">
                MOTOR LÄUFT! Der {hotwire.carName} gehört dir!
              </div>
              <button
                type="button"
                onClick={onSuccess}
                className="min-h-[48px] bg-[#56AC4D] hover:bg-[#A9FF9F] text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                LOSFAHREN!
              </button>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-[#C46C71]">
                KURZSCHLUSS! Hupe &amp; Alarm wecken die Polizei!
              </div>
              <button
                type="button"
                onClick={onFail}
                className="min-h-[48px] bg-[#813338] hover:bg-[#C46C71] text-white font-c64 text-xs border-2 border-[#C46C71] cursor-pointer"
              >
                WEITER
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
