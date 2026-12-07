import React, { useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney, hasSpecialist, randInt } from '../game/engine';
import type { Player } from '../game/types';
import { PokerTab } from './PokerTab';

interface CasinoModalProps {
  player: Player;
  casinoBonus?: boolean;
  onCashDelta: (delta: number, logText: string, tone: 'good' | 'bad' | 'info') => void;
  onClose: () => void;
}

const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const SLOT_SYMBOLS = ['7', '$', '★', '♠', '♣', '♥'];
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS_BJ = [
  { label: 'A', val: 11 },
  { label: '2', val: 2 },
  { label: '3', val: 3 },
  { label: '4', val: 4 },
  { label: '5', val: 5 },
  { label: '6', val: 6 },
  { label: '7', val: 7 },
  { label: '8', val: 8 },
  { label: '9', val: 9 },
  { label: '10', val: 10 },
  { label: 'B', val: 10 },
  { label: 'D', val: 10 },
  { label: 'K', val: 10 },
];

interface BjCard {
  label: string;
  suit: string;
  val: number;
}

function drawCard(): BjCard {
  const r = RANKS_BJ[randInt(0, RANKS_BJ.length - 1)];
  const s = SUITS[randInt(0, SUITS.length - 1)];
  return { label: r.label, suit: s, val: r.val };
}

function handValue(cards: BjCard[]): number {
  let total = cards.reduce((s, c) => s + c.val, 0);
  let aces = cards.filter((c) => c.label === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export const CasinoModal: React.FC<CasinoModalProps> = ({
  player,
  casinoBonus,
  onCashDelta,
  onClose,
}) => {
  const [tab, setTab] = useState<'roulette' | 'slots' | 'bj' | 'poker'>('roulette');
  const [bet, setBet] = useState(100);
  const [betType, setBetType] = useState<'red' | 'black' | 'even' | 'odd' | 'zero'>('red');
  const [spinning, setSpinning] = useState(false);
  const [lastNumber, setLastNumber] = useState<number | null>(null);
  const [reels, setReels] = useState<[string, string, string]>(['7', '$', '7']);
  const [message, setMessage] = useState('Machen Sie Ihr Spiel, meine Herren!');

  // 17 & 4 (Black Jack) State
  const [pHand, setPHand] = useState<BjCard[]>([]);
  const [dHand, setDHand] = useState<BjCard[]>([]);
  const [bjActive, setBjActive] = useState(false);
  const [bjBet, setBjBet] = useState(0);
  const [bjMsg, setBjMsg] = useState('Setze einen Betrag und starte eine Runde 17 & 4.');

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
          const baseProfit = bet * (winMult - 1);
          const profit = casinoBonus ? Math.round(baseProfit * 1.2) : baseProfit;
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
          const profit = Math.round(cost * mult * (casinoBonus ? 1.2 : 1));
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

  // --- Black Jack (17 & 4) ---
  const startBj = () => {
    if (player.cash < bet) {
      sidAudio.error();
      setBjMsg('Nicht genug Bargeld!');
      return;
    }
    sidAudio.cardDeal();
    const ph = [drawCard(), drawCard()];
    const dh = [drawCard(), drawCard()];
    setPHand(ph);
    setDHand(dh);
    setBjBet(bet);
    const pv = handValue(ph);
    if (pv === 21) {
      const win = Math.round(bet * 1.5 * (casinoBonus ? 1.2 : 1));
      sidAudio.fanfare();
      setBjActive(false);
      setBjMsg(`BLACK JACK (21)! Sofortgewinn +${formatMoney(win)}!`);
      onCashDelta(win, `${player.name} landet Black Jack (+${formatMoney(win)})!`, 'good');
    } else {
      setBjActive(true);
      setBjMsg(`Du hast ${pv}. Karte ziehen oder halten?`);
    }
  };

  const hitBj = () => {
    if (!bjActive) return;
    sidAudio.cardDeal();
    const next = [...pHand, drawCard()];
    setPHand(next);
    const pv = handValue(next);
    if (pv > 21) {
      sidAudio.lossJingle();
      setBjActive(false);
      setBjMsg(`ÜBERKAUFT (${pv})! Einsatz -${formatMoney(bjBet)} verloren.`);
      onCashDelta(-bjBet, `${player.name} überkauft sich bei 17 & 4 (-${formatMoney(bjBet)}).`, 'bad');
    } else if (pv === 21) {
      standBj(next);
    } else {
      setBjMsg(`Du hast ${pv}. Noch eine Karte?`);
    }
  };

  const standBj = (customHand?: BjCard[]) => {
    if (!bjActive && !customHand) return;
    const finalP = customHand ?? pHand;
    const finalD = [...dHand];
    while (handValue(finalD) < 17) {
      finalD.push(drawCard());
    }
    setDHand(finalD);
    setBjActive(false);

    const pv = handValue(finalP);
    const dv = handValue(finalD);

    if (dv > 21 || pv > dv) {
      const win = Math.round(bjBet * (casinoBonus ? 1.2 : 1));
      sidAudio.fanfare();
      setBjMsg(`GEWONNEN! Du ${pv} vs. Bank ${dv} (+${formatMoney(win)}).`);
      onCashDelta(win, `${player.name} schlägt die Bank bei 17 & 4 (+${formatMoney(win)})!`, 'good');
    } else if (pv === dv) {
      sidAudio.keyClick();
      setBjMsg(`UNENTSCHIEDEN (${pv}:${dv}). Einsatz zurück.`);
    } else {
      sidAudio.lossJingle();
      setBjMsg(`VERLOREN! Bank ${dv} schlägt deine ${pv} (-${formatMoney(bjBet)}).`);
      onCashDelta(-bjBet, `${player.name} verliert ${formatMoney(bjBet)} bei 17 & 4.`, 'bad');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Grand Casino"
    >
      <div className="w-full max-w-lg bg-[#160E1F] border-2 border-[#EDF171] text-white flex flex-col">
        <div className="px-4 py-3 bg-[#8E3C97] border-b-2 border-[#EDF171] flex items-center justify-between">
          <div>
            <span className="font-c64 text-xs text-[#EDF171]">GRAND CASINO</span>
            {casinoBonus && (
              <span className="ml-2 text-[11px] font-term text-[#A9FF9F]">+20% GEWINN-NACHT!</span>
            )}
          </div>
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
        <div className="grid grid-cols-4 border-b border-[#4A4A4A] font-term text-[11px] sm:text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('roulette')}
            className={`min-h-[44px] cursor-pointer ${
              tab === 'roulette' ? 'bg-[#56AC4D] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            ROULETTE
          </button>
          <button
            type="button"
            onClick={() => setTab('slots')}
            className={`min-h-[44px] cursor-pointer ${
              tab === 'slots' ? 'bg-[#EDF171] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            AUTOMAT
          </button>
          <button
            type="button"
            onClick={() => setTab('bj')}
            className={`min-h-[44px] cursor-pointer ${
              tab === 'bj' ? 'bg-[#75CEC8] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            17 &amp; 4
          </button>
          <button
            type="button"
            onClick={() => setTab('poker')}
            className={`min-h-[44px] cursor-pointer ${
              tab === 'poker' ? 'bg-[#9AD284] text-black' : 'bg-black text-[#B2B2B2]'
            }`}
          >
            POKER
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4 font-term text-sm">
          <div className="flex justify-between text-xs bg-black border border-[#4A4A4A] px-3 py-2">
            <span>Bargeld: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong></span>
            <span>Einsatz: <strong className="text-[#EDF171]">{formatMoney(bet)}</strong></span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[50, 100, 250, 500].map((v) => (
              <button
                key={v}
                type="button"
                disabled={bjActive && tab === 'bj'}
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
          ) : tab === 'slots' ? (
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
          ) : (
            <>
              <div className="bg-[#154217] border-2 border-[#75CEC8] p-4 flex flex-col gap-3">
                <div>
                  <div className="text-[11px] text-[#B2B2B2] mb-1">
                    BANK: {dHand.length === 0 ? '-' : bjActive ? `${dHand[0].val} + ?` : handValue(dHand)}
                  </div>
                  <div className="flex flex-wrap gap-1.5 min-h-[44px]">
                    {dHand.map((c, i) => (
                      <CardBox key={i} card={c} hidden={bjActive && i === 1} />
                    ))}
                  </div>
                </div>
                <div className="border-t border-[#56AC4D]/40 pt-2">
                  <div className="text-[11px] text-[#EDF171] mb-1">
                    DEINE HAND: {pHand.length === 0 ? '-' : handValue(pHand)}
                  </div>
                  <div className="flex flex-wrap gap-1.5 min-h-[44px]">
                    {pHand.map((c, i) => (
                      <CardBox key={i} card={c} />
                    ))}
                  </div>
                </div>
                <div className="text-xs text-[#EDF171] text-center pt-1">{bjMsg}</div>
              </div>

              {bjActive ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={hitBj}
                    className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
                  >
                    KARTE!
                  </button>
                  <button
                    type="button"
                    onClick={() => standBj()}
                    className="min-h-[48px] bg-[#2E2C9B] hover:bg-[#706DEB] text-white font-c64 text-xs border-2 border-[#706DEB] cursor-pointer"
                  >
                    HALTEN
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startBj}
                  className="min-h-[48px] bg-[#75CEC8] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
                >
                  GEBEN ({formatMoney(bet)})
                </button>
              )}
            </>
          )}

          {tab === 'poker' && (
            <PokerTab
              playerCash={player.cash}
              hasConsigliere={hasSpecialist(player, 'lawyer')}
              casinoBonus={casinoBonus}
              onCashDelta={onCashDelta}
            />
          )}
        </div>
      </div>
    </div>
  );
};

const CardBox: React.FC<{ card: BjCard; hidden?: boolean }> = ({ card, hidden }) => {
  if (hidden) {
    return (
      <div className="w-10 h-12 bg-[#2E2C9B] border-2 border-white flex items-center justify-center font-c64 text-xs text-[#75CEC8]">
        ?
      </div>
    );
  }
  const red = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      className={`w-10 h-12 bg-white border-2 border-black flex flex-col items-center justify-center font-bold text-xs leading-none ${
        red ? 'text-[#813338]' : 'text-black'
      }`}
    >
      <span>{card.label}</span>
      <span className="text-sm">{card.suit}</span>
    </div>
  );
};
