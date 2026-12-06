import React, { useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney, randInt } from '../game/engine';
import type { Player } from '../game/types';

interface CasinoModalProps {
  player: Player;
  onCashDelta: (delta: number, logText: string, tone: 'good' | 'bad' | 'info') => void;
  onClose: () => void;
}

const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const SLOT_SYMBOLS = ['7', '$', '★', '♠', '♣', '♥'];

export const CasinoModal: React.FC<CasinoModalProps> = ({
  player,
  onCashDelta,
  onClose,
}) => {
  const [tab, setTab] = useState<'roulette' | 'slots'>('roulette');
  const [bet, setBet] = useState(100);
  const [betType, setBetType] = useState<'red' | 'black' | 'even' | 'odd' | 'zero'>('red');
  const [spinning, setSpinning] = useState(false);
  const [lastNumber, setLastNumber] = useState<number | null>(null);
  const [reels, setReels] = useState<[string, string, string]>(['7', '$', '7']);
  const [message, setMessage] = useState('Machen Sie Ihr Spiel, meine Herren!');

  const spinRoulette = () => {
    if (spinning) return;
    if (player.cash < bet) {
      sidAudio.error();
      setMessage('Nicht genug Bargeld für diesen Einsatz!');
      return;
    }
    setSpinning(true);
    setMessage('Nichts geht mehr...');
    let ticks = 0;
    const id = window.setInterval(() => {
      sidAudio.rouletteTick();
      setLastNumber(randInt(0, 36));
      ticks += 1;
      if (ticks >= 12) {
        window.clearInterval(id);
        const result = randInt(0, 36);
        setLastNumber(result);
        const isRed = RED_NUMS.has(result);
        const isBlack = result !== 0 && !isRed;
        let winMult = 0;
        if (betType === 'zero' && result === 0) winMult = 35;
        if (betType === 'red' && isRed) winMult = 2;
        if (betType === 'black' && isBlack) winMult = 2;
        if (betType === 'even' && result !== 0 && result % 2 === 0) winMult = 2;
        if (betType === 'odd' && result % 2 === 1) winMult = 2;

        if (winMult > 0) {
          const profit = bet * (winMult - 1);
          sidAudio.fanfare();
          setMessage(`Kugel fällt auf ${result} (${result === 0 ? 'GRÜN' : isRed ? 'ROT' : 'SCHWARZ'})! Gewinn: +${formatMoney(profit)}`);
          onCashDelta(profit, `${player.name} gewinnt ${formatMoney(profit)} beim Roulette!`, 'good');
        } else {
          sidAudio.lossJingle();
          setMessage(`Kugel fällt auf ${result} (${result === 0 ? 'GRÜN' : isRed ? 'ROT' : 'SCHWARZ'}). Einsatz verloren.`);
          onCashDelta(-bet, `${player.name} verliert ${formatMoney(bet)} beim Roulette.`, 'bad');
        }
        setSpinning(false);
      }
    }, 80);
  };

  const pullSlots = () => {
    if (spinning) return;
    const cost = Math.min(bet, 500);
    if (player.cash < cost) {
      sidAudio.error();
      setMessage('Zu wenig Bargeld!');
      return;
    }
    setSpinning(true);
    setMessage('Walzen drehen...');
    let ticks = 0;
    const id = window.setInterval(() => {
      sidAudio.rouletteTick();
      setReels([
        SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
        SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
        SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
      ]);
      ticks += 1;
      if (ticks >= 10) {
        window.clearInterval(id);
        const r: [string, string, string] = [
          SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
          SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
          SLOT_SYMBOLS[randInt(0, SLOT_SYMBOLS.length - 1)],
        ];
        setReels(r);
        if (r[0] === r[1] && r[1] === r[2]) {
          const mult = r[0] === '7' ? 12 : r[0] === '$' ? 8 : 5;
          const profit = cost * mult;
          sidAudio.rankUp();
          setMessage(`JACKPOT! ${r.join(' ')} — Gewinn: +${formatMoney(profit)}!`);
          onCashDelta(profit, `${player.name} knackt den Automaten (+${formatMoney(profit)})!`, 'good');
        } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
          const profit = Math.round(cost * 0.5);
          sidAudio.cash();
          setMessage(`Paar! Kleiner Gewinn: +${formatMoney(profit)}.`);
          onCashDelta(profit, `${player.name} gewinnt ${formatMoney(profit)} am Automaten.`, 'good');
        } else {
          sidAudio.error();
          setMessage(`Leider nichts. -${formatMoney(cost)}.`);
          onCashDelta(-cost, `${player.name} verzockt ${formatMoney(cost)} am Automaten.`, 'bad');
        }
        setSpinning(false);
      }
    }, 75);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Grand Casino"
    >
      <div className="w-full max-w-lg bg-[#160E1F] border-2 border-[#EDF171] text-white flex flex-col">
        <div className="px-4 py-3 bg-[#8E3C97] border-b-2 border-[#EDF171] flex items-center justify-between">
          <span className="font-c64 text-xs text-[#EDF171]">GRAND CASINO</span>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onClose();
            }}
            className="min-h-[38px] px-3 bg-black text-white border border-white font-term text-xs font-bold cursor-pointer"
          >
            ZURÜCK ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-[#4A4A4A] font-term text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('roulette')}
            className={`min-h-[42px] cursor-pointer ${
              tab === 'roulette' ? 'bg-[#56AC4D] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            8-BIT ROULETTE
          </button>
          <button
            type="button"
            onClick={() => setTab('slots')}
            className={`min-h-[42px] cursor-pointer ${
              tab === 'slots' ? 'bg-[#EDF171] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            EINARMIGER BANDIT
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 font-term text-sm">
          <div className="flex justify-between text-xs bg-black border border-[#4A4A4A] px-3 py-2">
            <span>Bargeld: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong></span>
            <span>Einsatz: <strong className="text-[#EDF171]">{formatMoney(bet)}</strong></span>
          </div>

          {/* Einsatz-Wahl */}
          <div className="grid grid-cols-4 gap-1.5">
            {[50, 100, 250, 500].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  sidAudio.keyClick();
                  setBet(v);
                }}
                className={`min-h-[40px] text-xs font-bold border cursor-pointer ${
                  bet === v
                    ? 'bg-[#EDF171] text-black border-white'
                    : 'bg-black text-white border-[#4A4A4A]'
                }`}
              >
                ${v}
              </button>
            ))}
          </div>

          {tab === 'roulette' ? (
            <>
              <div className="bg-[#154217] border-2 border-[#EDF171] p-5 flex flex-col items-center gap-2">
                <div
                  className={`w-20 h-20 flex items-center justify-center font-c64 text-2xl border-4 border-[#EDF171] ${
                    lastNumber === null
                      ? 'bg-black text-[#7B7B7B]'
                      : lastNumber === 0
                      ? 'bg-[#56AC4D] text-black'
                      : RED_NUMS.has(lastNumber)
                      ? 'bg-[#813338] text-white'
                      : 'bg-black text-white'
                  }`}
                >
                  {lastNumber === null ? '--' : lastNumber}
                </div>
                <div className="text-xs text-[#EDF171] text-center">{message}</div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-xs">
                {[
                  { id: 'red', label: 'ROT (2x)' },
                  { id: 'black', label: 'SCHW (2x)' },
                  { id: 'even', label: 'GER (2x)' },
                  { id: 'odd', label: 'UNG (2x)' },
                  { id: 'zero', label: '0 (35x)' },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBetType(b.id as typeof betType)}
                    className={`min-h-[42px] px-1 font-bold border cursor-pointer ${
                      betType === b.id
                        ? 'bg-[#75CEC8] text-black border-white'
                        : 'bg-black text-white border-[#4A4A4A]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={spinning}
                onClick={spinRoulette}
                className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                {spinning ? 'KUGEL ROLLT...' : 'DREHEN!'}
              </button>
            </>
          ) : (
            <>
              <div className="bg-black border-2 border-[#EDF171] p-5 flex flex-col items-center gap-3">
                <div className="grid grid-cols-3 gap-3">
                  {reels.map((sym, i) => (
                    <div
                      key={i}
                      className="w-16 h-16 bg-[#1C1C2A] border-2 border-[#706DEB] flex items-center justify-center font-c64 text-2xl text-[#EDF171]"
                    >
                      {sym}
                    </div>
                  ))}
                </div>
                <div className="text-xs text-[#75CEC8] text-center">{message}</div>
              </div>
              <button
                type="button"
                disabled={spinning}
                onClick={pullSlots}
                className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                {spinning ? 'DREHT...' : `HEBEL ZIEHEN (${formatMoney(bet)})`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
