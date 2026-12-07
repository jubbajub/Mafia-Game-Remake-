import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { C64 } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { PubJobKind, TaskDifficulty } from '../game/types';
import { scaleReward, TASK_DIFFICULTY_META } from './TaskDifficultyModal';

export interface PubJobResult {
  kind: PubJobKind;
  difficulty: TaskDifficulty;
  success: boolean;
  cashEarned: number;
  pointsEarned: number;
  wantedGain: number;
  summary: string;
}

interface PubJobModalProps {
  kind: PubJobKind;
  difficulty: TaskDifficulty;
  onComplete: (result: PubJobResult) => void;
  onCancel: () => void;
}

const SYMBOLS = [
  { id: 0, label: 'KLOPFEN', icon: '✊', color: '#EDF171' },
  { id: 1, label: 'HUT', icon: '🎩', color: '#75CEC8' },
  { id: 2, label: 'MÜNZE', icon: '🪙', color: '#9AD284' },
  { id: 3, label: 'GLAS', icon: '🥃', color: '#E09F5A' },
];

interface MathQuestion {
  prompt: string;
  answer: number;
  options: number[];
}

function makeMathQuestion(round: number): MathQuestion {
  const aQty = Math.floor(Math.random() * 4) + 2;
  const aPrice = [15, 20, 25, 30, 40][Math.floor(Math.random() * 5)];
  const bQty = Math.floor(Math.random() * 4) + 1 + round;
  const bPrice = [5, 10, 12, 15][Math.floor(Math.random() * 4)];
  const answer = aQty * aPrice + bQty * bPrice;

  const opts = new Set<number>([answer]);
  while (opts.size < 4) {
    const delta = [-20, -15, -10, -5, 5, 10, 15, 25][Math.floor(Math.random() * 8)];
    const candidate = answer + delta;
    if (candidate > 0) opts.add(candidate);
  }
  const sorted = Array.from(opts).sort(() => Math.random() - 0.5);
  return {
    prompt: `${aQty}× $${aPrice} Whisky  +  ${bQty}× $${bPrice} Zigarren`,
    answer,
    options: sorted,
  };
}

export const PubJobModal: React.FC<PubJobModalProps> = ({
  kind,
  difficulty,
  onComplete,
  onCancel,
}) => {
  const meta = TASK_DIFFICULTY_META[difficulty];
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState<PubJobResult | null>(null);

  // === TASK 1: POUR (3 Whisky glasses) ===
  const initWidth = Math.min(34, Math.max(11, Math.round(18 * meta.zoneMult)));
  const [pourGlass, setPourGlass] = useState(1);
  const [pourLevel, setPourLevel] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [pourStrikes, setPourStrikes] = useState(0);
  const [pourTarget, setPourTarget] = useState(() => ({ min: 62, max: Math.min(94, 62 + initWidth) }));
  const [pourMsg, setPourMsg] = useState('Halte ZAPFEN gedrückt (oder SPACE) & stoppe im gelben Bereich!');
  const pourLevelRef = useRef(0);

  // === TASK 2: PASSWORD (Speakeasy knock code, 2 rounds) ===
  const [pwRound, setPwRound] = useState(1);
  const [pwSeq, setPwSeq] = useState<number[]>([]);
  const [pwShowIdx, setPwShowIdx] = useState<number | null>(null);
  const [pwPhase, setPwPhase] = useState<'ready' | 'showing' | 'input'>('ready');
  const [pwInput, setPwInput] = useState<number[]>([]);
  const [pwMsg, setPwMsg] = useState('Merke dir das geheime Türsteher-Signal & gib es korrekt ein.');

  // === TASK 3: COUNT (Backroom ledger math, 3 questions, scaled timer) ===
  const [cntRound, setCntRound] = useState(1);
  const [cntQ, setCntQ] = useState<MathQuestion>(() => makeMathQuestion(0));
  const [cntCorrect, setCntCorrect] = useState(0);
  const [cntTime, setCntTime] = useState(() => Math.round(24 * meta.timeMult));
  const [cntMsg, setCntMsg] = useState('Rechne 3 Hinterzimmer-Quittungen korrekt ab!');

  const finish = useCallback((res: PubJobResult) => {
    setDone(res);
    if (res.success) sidAudio.fanfare();
    else sidAudio.lossJingle();
  }, []);

  // --- POUR LOGIC ---
  useEffect(() => {
    if (kind !== 'pour' || !pouring || done) return;
    const speed = (1.9 + (pourGlass - 1) * 0.45) * meta.speedMult;
    const id = window.setInterval(() => {
      setPourLevel((prev) => {
        const next = Math.min(100, prev + speed);
        pourLevelRef.current = next;
        if (next >= 100) {
          setPouring(false);
          sidAudio.error();
          setPourStrikes((s) => {
            const ns = s + 1;
            if (ns >= 2) {
              const tip = scaleReward(40, difficulty, 5);
              finish({
                kind: 'pour',
                difficulty,
                success: false,
                cashEarned: tip,
                pointsEarned: scaleReward(5, difficulty),
                wantedGain: 2,
                summary: `Übergelaufen! Der Wirt zieht den Schaden ab — nur ${formatMoney(tip)} Trinkgeld.`,
              });
            } else {
              setPourMsg('Übergelaufen! 1 Fehler übrig — nächstes Glas vorsichtiger!');
              setPourLevel(0);
              pourLevelRef.current = 0;
            }
            return ns;
          });
        }
        return next;
      });
    }, 28);
    return () => window.clearInterval(id);
  }, [kind, pouring, done, pourGlass, meta.speedMult, difficulty, finish]);

  const stopPour = useCallback(() => {
    if (!pouring || done) return;
    setPouring(false);
    const lv = pourLevelRef.current;
    if (lv >= pourTarget.min && lv <= pourTarget.max) {
      sidAudio.cash();
      if (pourGlass >= 3) {
        const rawCash = 230 + (pourStrikes === 0 ? 90 : 0);
        const cash = scaleReward(rawCash, difficulty, 5);
        const pts = scaleReward(pourStrikes === 0 ? 65 : 45, difficulty);
        finish({
          kind: 'pour',
          difficulty,
          success: true,
          cashEarned: cash,
          pointsEarned: pts,
          wantedGain: 4,
          summary: `Alle 3 Gläser perfekt (${meta.label} ${meta.rewardPct})! Lohn: ${formatMoney(cash)}, +${pts} Pkt.`,
        });
      } else {
        const nextMin = Math.floor(Math.random() * 18) + 54;
        const w = Math.min(32, Math.max(10, Math.round((pourGlass === 1 ? 16 : 13) * meta.zoneMult)));
        setPourGlass((g) => g + 1);
        setPourTarget({ min: nextMin, max: Math.min(94, nextMin + w) });
        setPourLevel(0);
        pourLevelRef.current = 0;
        setPourMsg(`Glas ${pourGlass} perfekt (${Math.round(lv)}%)! Weiter mit Glas ${pourGlass + 1}/3.`);
      }
    } else {
      sidAudio.error();
      const ns = pourStrikes + 1;
      setPourStrikes(ns);
      if (ns >= 2) {
        const tip = scaleReward(40, difficulty, 5);
        finish({
          kind: 'pour',
          difficulty,
          success: false,
          cashEarned: tip,
          pointsEarned: scaleReward(5, difficulty),
          wantedGain: 2,
          summary: `Falsch gezapft (${Math.round(lv)}%). 2 Fehler — nur ${formatMoney(tip)}.`,
        });
      } else {
        setPourLevel(0);
        pourLevelRef.current = 0;
        setPourMsg(
          lv < pourTarget.min
            ? `Zu wenig (${Math.round(lv)}%)! Nochmal versuchen (1 Fehler übrig).`
            : `Zu voll (${Math.round(lv)}%)! Nochmal versuchen (1 Fehler übrig).`
        );
      }
    }
  }, [pouring, done, pourTarget, pourGlass, pourStrikes, difficulty, meta, finish]);

  // Keyboard space support for POUR
  useEffect(() => {
    if (kind !== 'pour' || done) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setStarted(true);
        setPouring(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        stopPour();
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [kind, done, stopPour]);

  // --- PASSWORD LOGIC ---
  const playPasswordRound = useCallback((roundNum: number) => {
    const baseLen =
      difficulty === 'easy'
        ? roundNum === 1 ? 3 : 4
        : difficulty === 'medium'
        ? roundNum === 1 ? 4 : 5
        : roundNum === 1 ? 4 : 6;
    const stepMs = difficulty === 'easy' ? 780 : difficulty === 'medium' ? 600 : 480;
    const litMs = difficulty === 'easy' ? 480 : difficulty === 'medium' ? 350 : 270;

    const seq = Array.from({ length: baseLen }, () => Math.floor(Math.random() * 4));
    setStarted(true);
    setPwSeq(seq);
    setPwInput([]);
    setPwPhase('showing');
    setPwMsg(`Runde ${roundNum}/2: Schau genau hin (${baseLen} Zeichen)...`);

    let step = 0;
    const timer = window.setInterval(() => {
      if (step >= seq.length) {
        window.clearInterval(timer);
        setPwShowIdx(null);
        setPwPhase('input');
        setPwMsg(`Jetzt wiederholen! (0/${seq.length})`);
        return;
      }
      setPwShowIdx(seq[step]);
      sidAudio.rouletteTick();
      window.setTimeout(() => setPwShowIdx(null), litMs);
      step++;
    }, stepMs);
  }, [difficulty]);

  const pressPwSymbol = (symId: number) => {
    if (pwPhase !== 'input' || done) return;
    sidAudio.keyClick();
    const expected = pwSeq[pwInput.length];
    if (symId !== expected) {
      finish({
        kind: 'password',
        difficulty,
        success: false,
        cashEarned: 0,
        pointsEarned: 0,
        wantedGain: 6,
        summary: 'Falsches Klopfzeichen! Ein Spitzel wurde eingelassen — kein Lohn (+6 Fahndung).',
      });
      return;
    }
    const nextIn = [...pwInput, symId];
    setPwInput(nextIn);
    if (nextIn.length >= pwSeq.length) {
      if (pwRound >= 2) {
        const cash = scaleReward(340, difficulty, 5);
        const pts = scaleReward(70, difficulty);
        finish({
          kind: 'password',
          difficulty,
          success: true,
          cashEarned: cash,
          pointsEarned: pts,
          wantedGain: 4,
          summary: `Perfekte Türkontrolle (${meta.label} ${meta.rewardPct})! +${formatMoney(cash)} & +${pts} Pkt.`,
        });
      } else {
        sidAudio.lockClick();
        setPwRound(2);
        setPwMsg('Runde 1 korrekt! Starte Runde 2...');
        window.setTimeout(() => playPasswordRound(2), 700);
      }
    } else {
      setPwMsg(`Korrekt! Weiter (${nextIn.length}/${pwSeq.length})...`);
    }
  };

  // --- COUNT LOGIC ---
  useEffect(() => {
    if (kind !== 'count' || done) return;
    const id = window.setInterval(() => {
      setCntTime((t) => {
        if (t <= 1) {
          const cash = scaleReward(cntCorrect * 70, difficulty, 5);
          finish({
            kind: 'count',
            difficulty,
            success: false,
            cashEarned: cash,
            pointsEarned: scaleReward(cntCorrect * 15, difficulty),
            wantedGain: 2,
            summary: `Zeit abgelaufen! ${cntCorrect}/3 Quittungen geprüft — ${formatMoney(cash)}.`,
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [kind, done, cntCorrect, difficulty, finish]);

  const answerMath = (val: number) => {
    if (done) return;
    setStarted(true);
    const isRight = val === cntQ.answer;
    const nextCorrect = cntCorrect + (isRight ? 1 : 0);
    if (isRight) sidAudio.cash();
    else sidAudio.error();
    setCntCorrect(nextCorrect);

    if (cntRound >= 3) {
      const ok = nextCorrect >= 2;
      const rawCash = nextCorrect === 3 ? 310 : nextCorrect === 2 ? 190 : 50;
      const cash = scaleReward(rawCash, difficulty, 5);
      const pts = scaleReward(nextCorrect * 22, difficulty);
      finish({
        kind: 'count',
        difficulty,
        success: ok,
        cashEarned: cash,
        pointsEarned: pts,
        wantedGain: 3,
        summary: `${nextCorrect}/3 Quittungen korrekt (${meta.label} ${meta.rewardPct})! Auszahlung: ${formatMoney(cash)}.`,
      });
    } else {
      const nr = cntRound + 1;
      setCntRound(nr);
      setCntQ(makeMathQuestion(nr - 1));
      setCntMsg(isRight ? 'Stimmt exakt! Nächste Quittung:' : `Falsch (richtig: $${cntQ.answer})! Nächste Quittung:`);
    }
  };

  const titleMap: Record<PubJobKind, { title: string; sub: string }> = {
    pour: { title: 'KNEIPEN-JOB: WHISKY ZAPFEN', sub: '3 Gläser exakt bis zur Markierung füllen' },
    password: { title: 'KNEIPEN-JOB: TÜRSTEHER-CODE', sub: 'Geheime Klopfzeichen merken & wiederholen' },
    count: { title: 'KNEIPEN-JOB: KASSENSTURZ', sub: '3 Hinterzimmer-Quittungen unter Zeitdruck prüfen' },
  };

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gelegenheitsjob im Blauen Engel"
    >
      <div className="w-full max-w-md border-4 border-[#EDF171] bg-[#141226] text-white font-term shadow-[8px_8px_0_#000]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-4 border-[#EDF171] bg-[#2E2C9B] px-3 py-2.5">
          <div>
            <div className="font-c64 text-[10px] sm:text-xs text-[#EDF171]">
              {titleMap[kind].title}
            </div>
            <div className="text-[11px] text-[#75CEC8] mt-0.5">{titleMap[kind].sub}</div>
          </div>
          <span className={`border border-[#EDF171] bg-black px-1.5 py-0.5 text-[10px] shrink-0 ${meta.badgeColor}`}>
            {meta.label} · {meta.rewardPct}
          </span>
        </div>

        <div className="space-y-3 p-4">
          {/* === POUR UI === */}
          {kind === 'pour' && (
            <>
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#EDF171]">GLAS {pourGlass}/3</span>
                <span className={pourStrikes > 0 ? 'text-[#C46C71]' : 'text-[#A9FF9F]'}>
                  FEHLER: {pourStrikes}/2
                </span>
              </div>

              {/* Pixel-art Glass Meter */}
              <div className="mx-auto flex w-28 flex-col items-center">
                <div className="relative h-44 w-24 border-4 border-[#B2B2B2] border-t-0 bg-[#090812]">
                  {/* Target golden zone */}
                  <div
                    className="absolute inset-x-0 border-y-2 border-[#EDF171] bg-[#EDF171]/20 z-10"
                    style={{
                      bottom: `${pourTarget.min}%`,
                      height: `${pourTarget.max - pourTarget.min}%`,
                    }}
                  />
                  {/* Whisky fill */}
                  <div
                    className="absolute inset-x-0 bottom-0 transition-none"
                    style={{
                      height: `${pourLevel}%`,
                      backgroundColor:
                        pourLevel >= pourTarget.min && pourLevel <= pourTarget.max
                          ? C64.lightGreen
                          : pourLevel > pourTarget.max
                          ? C64.red
                          : '#C97A2B',
                    }}
                  />
                </div>
                <div className="mt-1.5 text-xs font-bold tabular-nums text-[#EDF171]">
                  {Math.round(pourLevel)}% (Ziel: {pourTarget.min}–{pourTarget.max}%)
                </div>
              </div>

              <div className="border border-[#4A4778] bg-black px-2.5 py-1.5 text-center text-xs text-[#EDF171]">
                {done ? done.summary : pourMsg}
              </div>

              {!done && (
                <button
                  type="button"
                  onPointerDown={() => {
                    setStarted(true);
                    setPouring(true);
                  }}
                  onPointerUp={stopPour}
                  onPointerLeave={() => pouring && stopPour()}
                  className={`min-h-[52px] w-full border-2 font-c64 text-xs select-none touch-none cursor-pointer ${
                    pouring
                      ? 'border-[#EDF171] bg-[#C97A2B] text-black'
                      : 'border-[#A9FF9F] bg-[#2D5930] text-white'
                  }`}
                >
                  {pouring ? 'LOSLASSEN ZUM STOPPEN!' : 'GEDRÜCKT HALTEN: ZAPFEN'}
                </button>
              )}
            </>
          )}

          {/* === PASSWORD UI === */}
          {kind === 'password' && (
            <>
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#EDF171]">RUNDE {pwRound}/2</span>
                <span className="text-[#75CEC8]">
                  {pwPhase === 'input' ? `EINGABE: ${pwInput.length}/${pwSeq.length}` : pwPhase === 'showing' ? 'MERKEN...' : 'BEREIT'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {SYMBOLS.map((s) => {
                  const lit = pwShowIdx === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={pwPhase !== 'input' || Boolean(done)}
                      onClick={() => pressPwSymbol(s.id)}
                      className={`min-h-[68px] border-2 flex flex-col items-center justify-center gap-1 transition-transform cursor-pointer ${
                        lit
                          ? 'border-white bg-[#EDF171] text-black scale-105'
                          : 'border-[#6C5EB5] bg-[#1E1B3A] text-white active:bg-[#EDF171] active:text-black disabled:cursor-default'
                      }`}
                    >
                      <span className="text-xl leading-none">{s.icon}</span>
                      <span className="font-c64 text-[9px]">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="border border-[#4A4778] bg-black px-2.5 py-1.5 text-center text-xs text-[#EDF171]">
                {done ? done.summary : pwMsg}
              </div>

              {!done && pwPhase === 'ready' && (
                <button
                  type="button"
                  onClick={() => playPasswordRound(1)}
                  className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#56AC4D] font-c64 text-xs text-black cursor-pointer"
                >
                  SIGNAL ANZEIGEN
                </button>
              )}
            </>
          )}

          {/* === COUNT UI === */}
          {kind === 'count' && (
            <>
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#EDF171]">QUITTUNG {cntRound}/3</span>
                <span className="text-[#A9FF9F]">RICHTIG: {cntCorrect}</span>
                <span className={cntTime <= 7 ? 'text-[#C46C71] font-bold' : 'text-[#75CEC8]'}>
                  ZEIT: {cntTime}s
                </span>
              </div>

              <div className="border-2 border-[#75CEC8] bg-black p-4 text-center">
                <div className="text-[11px] text-[#B2B2B2] mb-1">GESAMTBETRAG?</div>
                <div className="font-c64 text-xs sm:text-sm text-[#EDF171] leading-relaxed">
                  {cntQ.prompt}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {cntQ.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(done)}
                    onClick={() => answerMath(opt)}
                    className="min-h-[48px] border-2 border-[#6C5EB5] bg-[#1E1B3A] hover:bg-[#2E2C9B] font-c64 text-xs text-white tabular-nums cursor-pointer"
                  >
                    ${opt}
                  </button>
                ))}
              </div>

              <div className="border border-[#4A4778] bg-black px-2.5 py-1.5 text-center text-xs text-[#EDF171]">
                {done ? done.summary : cntMsg}
              </div>
            </>
          )}

          {/* Footer button */}
          {done ? (
            <button
              type="button"
              onClick={() => onComplete(done)}
              className="min-h-[48px] w-full border-2 border-[#EDF171] bg-[#2E2C9B] font-c64 text-xs text-[#EDF171] cursor-pointer"
            >
              ABSCHLIESSEN
            </button>
          ) : (
            !started && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] w-full border border-[#626262] bg-[#181822] text-xs text-[#B2B2B2] hover:text-white cursor-pointer"
              >
                ABBRECHEN
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
