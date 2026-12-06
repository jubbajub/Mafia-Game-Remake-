import React, { useEffect, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';

interface C64BootScreenProps {
  onDone: () => void;
}

const LINES = [
  '    **** COMMODORE 64 BASIC V2 ****',
  ' 64K RAM SYSTEM  38911 BASIC BYTES FREE',
  '',
  'READY.',
  'LOAD "MAFIA 1986",8,1',
  '',
  'SEARCHING FOR MAFIA 1986',
  'LOADING',
  'READY.',
  'RUN',
];

export const C64BootScreen: React.FC<C64BootScreenProps> = ({ onDone }) => {
  const [visibleCount, setVisibleCount] = useState(4);

  useEffect(() => {
    const timers: number[] = [];
    const delays = [260, 480, 720, 1000, 3900, 4250];
    delays.forEach((d, idx) => {
      timers.push(
        window.setTimeout(() => {
          setVisibleCount(5 + idx);
          if (idx === 0 || idx === 5) {
            sidAudio.keyClick();
          }
        }, d)
      );
    });
    timers.push(
      window.setTimeout(() => {
        onDone();
      }, 4800)
    );

    const handleSkip = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        sidAudio.unlock();
        onDone();
      }
    };
    window.addEventListener('keydown', handleSkip);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('keydown', handleSkip);
    };
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={() => {
        sidAudio.unlock();
        sidAudio.bootBeep();
        onDone();
      }}
      className="w-full min-h-[520px] sm:min-h-[600px] bg-[#706DEB] p-4 sm:p-10 flex items-center justify-center text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EDF171]"
      aria-label="C64 Startsequenz überspringen"
    >
      <div className="w-full max-w-4xl min-h-[420px] sm:min-h-[480px] bg-[#2E2C9B] p-5 sm:p-8 font-c64 text-[#706DEB] text-[10px] sm:text-sm leading-6 sm:leading-8 tracking-wide relative flex flex-col justify-between">
        <div>
          {LINES.slice(0, visibleCount).map((line, i) => (
            <div key={i} className="whitespace-pre-wrap min-h-[1.5rem]">
              {line}
            </div>
          ))}
          <span className="inline-block w-3 h-4 bg-[#706DEB] align-middle c64-blink mt-1" />
        </div>

        <div className="my-6 border-2 border-[#706DEB] bg-[#23217C] px-4 py-4 sm:px-6 sm:py-5 text-center">
          <p className="font-term text-sm sm:text-lg font-semibold text-[#EDF171] leading-relaxed">
            Von Sefer für seinen besten Freund André.
            <br />
            Als nächstes baue ich ein Fußball- Manager{' '}
            <span className="font-sans" role="img" aria-label="grinsendes Gesicht">
              😀
            </span>
            .
          </p>
        </div>

        <div className="text-right font-term text-xs text-[#75CEC8] opacity-80">
          Klick / Taste zum Überspringen
        </div>
      </div>
    </button>
  );
};
