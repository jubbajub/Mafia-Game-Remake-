import React, { useMemo, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney } from '../game/engine';

interface PokerTabProps {
  playerCash: number;
  hasConsigliere: boolean;
  casinoBonus?: boolean;
  onCashDelta: (delta: number, logText: string, tone: 'good' | 'bad' | 'info') => void;
}

type Suit = '♠' | '♥' | '♦' | '♣';

interface Card {
  rank: number; // 2..14 (14 = Ace)
  suit: Suit;
}

type Stage = 'idle' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

interface AiBoss {
  name: string;
  style: 'tight' | 'aggro';
  cards: Card[];
  folded: boolean;
  bluffing: boolean;
  lastAction: string;
}

interface EvalScore {
  category: number; // 0..8
  label: string;
  tiebreak: number[];
}

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANK_LABELS: Record<number, string> = {
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};
const CAT_NAMES = [
  'Höchste Karte',
  'Ein Paar',
  'Zwei Paare',
  'Drilling',
  'Straße',
  'Flush',
  'Full House',
  'Vierling',
  'Straight Flush',
];

function rankLabel(r: number): string {
  return RANK_LABELS[r] ?? String(r);
}

function makeShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function compareEval(a: EvalScore, b: EvalScore): number {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreak.length, b.tiebreak.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreak[i] ?? 0) - (b.tiebreak[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evalFive(cards: Card[]): EvalScore {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || b[0] - a[0]
  );

  const isFlush = cards.every((c) => c.suit === cards[0].suit);
  const uniq = Array.from(new Set(ranks));
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) {
      straightHigh = uniq[0];
    } else if (uniq[0] === 14 && uniq[1] === 5 && uniq[4] === 2) {
      straightHigh = 5; // Wheel A-2-3-4-5
    }
  }
  const isStraight = straightHigh > 0;

  if (isFlush && isStraight) {
    return { category: 8, label: CAT_NAMES[8], tiebreak: [straightHigh] };
  }
  if (groups[0][1] === 4) {
    return { category: 7, label: CAT_NAMES[7], tiebreak: [groups[0][0], groups[1][0]] };
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return { category: 6, label: CAT_NAMES[6], tiebreak: [groups[0][0], groups[1][0]] };
  }
  if (isFlush) {
    return { category: 5, label: CAT_NAMES[5], tiebreak: ranks };
  }
  if (isStraight) {
    return { category: 4, label: CAT_NAMES[4], tiebreak: [straightHigh] };
  }
  if (groups[0][1] === 3) {
    return {
      category: 3,
      label: CAT_NAMES[3],
      tiebreak: [groups[0][0], ...groups.slice(1).map((g) => g[0])],
    };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 2,
      label: CAT_NAMES[2],
      tiebreak: [groups[0][0], groups[1][0], groups[2][0]],
    };
  }
  if (groups[0][1] === 2) {
    return {
      category: 1,
      label: CAT_NAMES[1],
      tiebreak: [groups[0][0], ...groups.slice(1).map((g) => g[0])],
    };
  }
  return { category: 0, label: CAT_NAMES[0], tiebreak: ranks };
}

function evalBestHand(cards: Card[]): EvalScore {
  if (cards.length < 5) {
    const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
    if (cards.length >= 2 && ranks[0] === ranks[1]) {
      return { category: 1, label: 'Pocket Paar', tiebreak: [ranks[0]] };
    }
    return { category: 0, label: `Hoch ${rankLabel(ranks[0] ?? 2)}`, tiebreak: ranks };
  }
  let best: EvalScore | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const sc = evalFive([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareEval(sc, best) > 0) best = sc;
          }
        }
      }
    }
  }
  return best ?? { category: 0, label: CAT_NAMES[0], tiebreak: [2] };
}

function CardView({ card, hidden }: { card?: Card; hidden?: boolean }) {
  if (hidden || !card) {
    return (
      <div className="flex h-12 w-9 items-center justify-center border-2 border-[#6C5EB5] bg-[#282058] font-c64 text-[10px] text-[#70A4B2]">
        ?
      </div>
    );
  }
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      className={`flex h-12 w-9 flex-col items-center justify-center border-2 border-black bg-[#F8FAFC] font-term text-xs font-bold leading-none shadow-[2px_2px_0_#000] ${
        isRed ? 'text-[#B91C1C]' : 'text-[#111827]'
      }`}
    >
      <span>{rankLabel(card.rank)}</span>
      <span className="text-sm">{card.suit}</span>
    </div>
  );
}

export const PokerTab: React.FC<PokerTabProps> = ({
  playerCash,
  hasConsigliere,
  casinoBonus,
  onCashDelta,
}) => {
  const [ante, setAnte] = useState(100);
  const [stage, setStage] = useState<Stage>('idle');
  const [deck, setDeck] = useState<Card[]>([]);
  const [board, setBoard] = useState<Card[]>([]);
  const [hole, setHole] = useState<Card[]>([]);
  const [pot, setPot] = useState(0);
  const [invested, setInvested] = useState(0);
  const [bosses, setBosses] = useState<AiBoss[]>([]);
  const [msg, setMsg] = useState('Texas Hold’em gegen Al Capone & Bugsy Moran.');

  const playerEval = useMemo(
    () => (hole.length === 2 ? evalBestHand([...hole, ...board]) : null),
    [hole, board]
  );

  const startHand = () => {
    if (playerCash < ante) {
      sidAudio.lossJingle();
      setMsg(`Nicht genug Bargeld für Einsatz ${formatMoney(ante)}.`);
      return;
    }
    sidAudio.chipClink();
    const d = makeShuffledDeck();
    const pHole = [d[0], d[1]];
    const b1: AiBoss = {
      name: 'Al Capone',
      style: 'aggro',
      cards: [d[2], d[3]],
      folded: false,
      bluffing: Math.random() < 0.3,
      lastAction: 'Blind gesetzt',
    };
    const b2: AiBoss = {
      name: 'Bugsy Moran',
      style: 'tight',
      cards: [d[4], d[5]],
      folded: false,
      bluffing: Math.random() < 0.2,
      lastAction: 'Blind gesetzt',
    };
    setDeck(d.slice(6));
    setHole(pHole);
    setBoard([]);
    setBosses([b1, b2]);
    setPot(ante * 3);
    setInvested(ante);
    setStage('preflop');
    onCashDelta(-ante, `Poker-Blind (${formatMoney(ante)}) gesetzt.`, 'info');
    setMsg('Pre-Flop: Check/Call, Erhöhen (+Ante) oder Aussteigen.');
  };

  const resolveShowdown = (finalBoard: Card[], curBosses: AiBoss[], finalPot: number, totalInv: number) => {
    const pScore = evalBestHand([...hole, ...finalBoard]);
    const active = curBosses.filter((b) => !b.folded);

    let winner: 'player' | string = 'player';
    let bestScore = pScore;

    for (const b of active) {
      const bs = evalBestHand([...b.cards, ...finalBoard]);
      if (compareEval(bs, bestScore) > 0) {
        bestScore = bs;
        winner = b.name;
      }
    }

    setStage('showdown');
    if (winner === 'player') {
      const payout = casinoBonus ? Math.round(finalPot * 1.1) : finalPot;
      sidAudio.fanfare();
      onCashDelta(
        payout,
        `POKER-SIEG (${pScore.label})! Pot ${formatMoney(payout)} gewonnen.`,
        'good'
      );
      setMsg(`DU GEWINNST ${formatMoney(payout)} mit ${pScore.label}!`);
    } else {
      sidAudio.lossJingle();
      setMsg(`${winner} gewinnt den Pot (${formatMoney(finalPot)}) mit ${bestScore.label}. (Einsatz: ${formatMoney(totalInv)})`);
    }
  };

  const advanceStreet = (raise: boolean) => {
    if (stage === 'idle' || stage === 'showdown') return;
    const betSize = raise ? ante : Math.round(ante * 0.5);

    if (raise && playerCash < betSize) {
      setMsg(`Nicht genug Bargeld zum Erhöhen (${formatMoney(betSize)}).`);
      return;
    }

    let nextPot = pot;
    let nextInv = invested;
    if (raise) {
      sidAudio.chipClink();
      onCashDelta(-betSize, `Poker-Erhöhung: ${formatMoney(betSize)}.`, 'info');
      nextPot += betSize;
      nextInv += betSize;
    } else {
      sidAudio.rouletteTick();
    }

    // AI decisions
    const updatedBosses = bosses.map((b) => {
      if (b.folded) return b;
      const sc = evalBestHand([...b.cards, ...board]);
      const strength = sc.category + (b.cards[0].rank + b.cards[1].rank) / 36;
      if (raise) {
        const callThreshold = b.style === 'aggro' ? 0.65 : 1.05;
        if (strength >= callThreshold || b.bluffing) {
          nextPot += betSize;
          return { ...b, lastAction: 'Mitgegangen (Call)' };
        }
        return { ...b, folded: true, lastAction: 'Ausgestiegen (Fold)' };
      }
      return { ...b, lastAction: 'Schiebt (Check)' };
    });

    setBosses(updatedBosses);
    setPot(nextPot);
    setInvested(nextInv);

    // Everyone folded!
    if (updatedBosses.every((b) => b.folded)) {
      const payout = casinoBonus ? Math.round(nextPot * 1.1) : nextPot;
      setStage('showdown');
      sidAudio.fanfare();
      onCashDelta(payout, `POKER-BLUFF! Alle Bosse passen — +${formatMoney(payout)}.`, 'good');
      setMsg(`Alle Bosse sind ausgestiegen! Du kassierst ${formatMoney(payout)}!`);
      return;
    }

    if (stage === 'preflop') {
      const nextBoard = deck.slice(0, 3);
      setBoard(nextBoard);
      setStage('flop');
      setMsg('Flop liegt aus! Weiter schieben oder Druck machen?');
    } else if (stage === 'flop') {
      const nextBoard = deck.slice(0, 4);
      setBoard(nextBoard);
      setStage('turn');
      setMsg('Turn liegt aus! Noch eine Karte bis zum Showdown.');
    } else if (stage === 'turn') {
      const nextBoard = deck.slice(0, 5);
      setBoard(nextBoard);
      setStage('river');
      setMsg('River liegt aus! Letzte Setzrunde vor dem Showdown.');
    } else if (stage === 'river') {
      resolveShowdown(board, updatedBosses, nextPot, nextInv);
    }
  };

  const handleFold = () => {
    if (stage === 'idle' || stage === 'showdown') return;
    sidAudio.lossJingle();
    setStage('showdown');
    setMsg(`Ausgestiegen. Einsatz von ${formatMoney(invested)} verloren.`);
  };

  const handleAutoHand = () => {
    if (stage === 'idle' || stage === 'showdown') {
      if (playerCash < ante) {
        setMsg(`Nicht genug Bargeld (${formatMoney(ante)}).`);
        return;
      }
      const d = makeShuffledDeck();
      const pH = [d[0], d[1]];
      const c1 = [d[2], d[3]];
      const c2 = [d[4], d[5]];
      const fullBoard = d.slice(6, 11);
      const pS = evalBestHand([...pH, ...fullBoard]);
      const b1S = evalBestHand([...c1, ...fullBoard]);
      const b2S = evalBestHand([...c2, ...fullBoard]);
      const totalPot = ante * 3;
      setHole(pH);
      setBoard(fullBoard);
      setBosses([
        { name: 'Al Capone', style: 'aggro', cards: c1, folded: false, bluffing: false, lastAction: b1S.label },
        { name: 'Bugsy Moran', style: 'tight', cards: c2, folded: false, bluffing: false, lastAction: b2S.label },
      ]);
      setPot(totalPot);
      setInvested(ante);
      setStage('showdown');

      if (compareEval(pS, b1S) >= 0 && compareEval(pS, b2S) >= 0) {
        const net = (casinoBonus ? Math.round(totalPot * 1.1) : totalPot) - ante;
        sidAudio.fanfare();
        onCashDelta(net, `AUTO-POKER GEWONNEN (${pS.label}): +${formatMoney(net)}!`, 'good');
        setMsg(`Auto-Hand SIEG! ${pS.label} schlägt Capone & Moran (+${formatMoney(net)} netto).`);
      } else {
        sidAudio.lossJingle();
        onCashDelta(-ante, `Auto-Poker verloren (${pS.label}): -${formatMoney(ante)}.`, 'bad');
        setMsg(`Auto-Hand verloren (${pS.label}). -${formatMoney(ante)}.`);
      }
      return;
    }

    // Finish active hand automatically
    const fullBoard = deck.slice(0, 5);
    setBoard(fullBoard);
    resolveShowdown(fullBoard, bosses, pot, invested);
  };

  const showBossCards = stage === 'showdown';

  return (
    <div className="space-y-3">
      {/* Ante selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#4A7043] bg-[#0F2414] px-2.5 py-2">
        <div className="font-term text-xs text-[#9AD284]">
          BLIND / ANTE:
        </div>
        <div className="flex gap-1.5">
          {[100, 250, 500].map((v) => (
            <button
              key={v}
              type="button"
              disabled={stage !== 'idle' && stage !== 'showdown'}
              onClick={() => setAnte(v)}
              className={`min-h-[40px] border-2 px-2.5 font-term text-xs font-bold tabular-nums ${
                ante === v
                  ? 'border-[#EDF171] bg-[#2D5930] text-[#EDF171]'
                  : 'border-[#4A7043] bg-[#132C19] text-[#ADADAD]'
              } disabled:opacity-50`}
            >
              ${v}
            </button>
          ))}
        </div>
        <div className="font-c64 text-[10px] text-[#EDF171] tabular-nums">
          POT: {formatMoney(pot)}
        </div>
      </div>

      {/* Poker Felt Table */}
      <div className="space-y-3 border-4 border-[#6E4B26] bg-[#144727] p-3 shadow-inner">
        {/* AI Bosses */}
        <div className="grid grid-cols-2 gap-2">
          {bosses.length === 0 ? (
            <div className="col-span-2 py-2 text-center font-term text-xs text-[#9AD284]">
              Al Capone &amp; Bugsy Moran warten am grünen Filz...
            </div>
          ) : (
            bosses.map((b) => (
              <div
                key={b.name}
                className={`border-2 p-2 ${
                  b.folded ? 'border-[#525252] bg-[#0E2617] opacity-60' : 'border-[#8BC34A]/50 bg-[#0D331B]'
                }`}
              >
                <div className="flex items-center justify-between font-term text-[11px]">
                  <span className="font-bold text-[#EDF171]">{b.name}</span>
                  {hasConsigliere && !b.folded && stage !== 'showdown' && b.bluffing && (
                    <span className="text-[10px] text-[#F59E0B]">[BLUFF?]</span>
                  )}
                </div>
                <div className="mt-1.5 flex gap-1.5">
                  <CardView card={b.cards[0]} hidden={!showBossCards || b.folded} />
                  <CardView card={b.cards[1]} hidden={!showBossCards || b.folded} />
                </div>
                <div className="mt-1 font-term text-[10px] text-[#D1FAE5]">
                  {b.lastAction}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Community Board */}
        <div className="space-y-1 text-center">
          <div className="font-term text-[10px] tracking-wider text-[#9AD284]">
            TISCHKARTEN ({stage.toUpperCase()})
          </div>
          <div className="flex justify-center gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <CardView key={i} card={board[i]} hidden={!board[i]} />
            ))}
          </div>
        </div>

        {/* Player Hole Cards */}
        <div className="flex items-center justify-between border-t-2 border-[#256D3F] pt-2">
          <div className="flex items-center gap-2">
            <CardView card={hole[0]} hidden={!hole[0]} />
            <CardView card={hole[1]} hidden={!hole[1]} />
          </div>
          <div className="text-right font-term text-xs">
            <div className="text-[#9AD284]">DEINE HAND</div>
            <div className="font-bold text-[#EDF171]">
              {playerEval ? playerEval.label : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Status message */}
      <div className="border-2 border-[#4A4778] bg-[#0B0A16] px-2.5 py-1.5 text-center font-term text-xs text-[#EDF171]">
        {msg}
      </div>

      {hasConsigliere && (
        <div className="text-center font-term text-[10px] text-[#70A4B2]">
          CONSIGLIERE AKTIV: Markiert mögliche Bluffs der KI-Bosse.
        </div>
      )}

      {/* Action Buttons */}
      {stage === 'idle' || stage === 'showdown' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={startHand}
            className="min-h-[46px] border-2 border-[#EDF171] bg-[#56AC4D] px-3 font-c64 text-[10px] text-black hover:bg-[#9AD284]"
          >
            NEUE HAND ({formatMoney(ante)})
          </button>
          <button
            type="button"
            onClick={handleAutoHand}
            className="min-h-[46px] border-2 border-[#70A4B2] bg-[#1B2B40] px-3 font-term text-xs font-bold text-[#70A4B2]"
          >
            AUTO-HAND ({formatMoney(ante)})
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => advanceStreet(false)}
            className="min-h-[44px] border-2 border-[#9AD284] bg-[#1E4728] font-term text-xs font-bold text-white"
          >
            {stage === 'river' ? 'SHOWDOWN' : 'CHECK'}
          </button>
          <button
            type="button"
            onClick={() => advanceStreet(true)}
            className="min-h-[44px] border-2 border-[#EDF171] bg-[#4A3B12] font-term text-xs font-bold text-[#EDF171]"
          >
            RAISE +${ante}
          </button>
          <button
            type="button"
            onClick={handleFold}
            className="min-h-[44px] border-2 border-[#B86962] bg-[#3E1B1F] font-term text-xs font-bold text-[#E6B8B3]"
          >
            FOLD
          </button>
          <button
            type="button"
            onClick={handleAutoHand}
            className="min-h-[44px] border-2 border-[#70A4B2] bg-[#1B2B40] font-term text-xs font-bold text-[#70A4B2]"
          >
            AUTO
          </button>
        </div>
      )}
    </div>
  );
};
