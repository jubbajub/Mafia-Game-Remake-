import React, { useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { drawLocationScene } from '../canvas/pixelArt';
import {
  CARS,
  GANG_ROLES,
  INVESTMENT_INTEREST_RATE,
  LOAN_DEADLINE_ROUNDS,
  LOAN_INTEREST_RATE,
  LOCATIONS,
  WEAPONS,
} from '../game/constants';
import {
  formatMoney,
  getCar,
  getCombatPower,
  getMaxCargo,
  getRank,
  getWeapon,
  randInt,
} from '../game/engine';
import type { CombatEnemy, GameState, LocationId, Player } from '../game/types';

interface LocationModalProps {
  state: GameState;
  locationId: LocationId;
  onClose: () => void;
  onUpdatePlayer: (
    updater: (p: Player) => Player,
    logText: string,
    tone?: 'info' | 'good' | 'bad' | 'warn',
    extra?: (s: GameState) => GameState
  ) => void;
  onStartCombat: (enemy: CombatEnemy) => void;
  onOpenCasino: () => void;
  onTriggerArrest: (charge: string, baseSentence: number) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  state,
  locationId,
  onClose,
  onUpdatePlayer,
  onStartCombat,
  onOpenCasino,
  onTriggerArrest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(null);
  const [amountInput, setAmountInput] = useState<string>('500');

  const loc = LOCATIONS[locationId];
  const player = state.players[state.currentPlayerIndex];
  const rank = getRank(player.points);
  const car = getCar(player.carId);
  const weapon = getWeapon(player.weaponId);
  const maxCargo = getMaxCargo(player);
  const territory = state.territories[locationId];
  const owner = territory ? state.players.find((p) => p.id === territory.ownerId) : null;
  const parsedAmount = Math.max(50, Math.floor(Number(amountInput) || 0));

  useEffect(() => {
    let tick = 0;
    const render = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      drawLocationScene(ctx, locationId, tick);
      tick += 1;
    };
    render();
    const id = window.setInterval(render, 110);
    return () => window.clearInterval(id);
  }, [locationId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sidAudio.keyClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const showMsg = (text: string, tone: 'good' | 'bad' | 'info' = 'info') => {
    setFeedback({ text, tone });
  };

  const handleExtort = () => {
    if (!loc.extortable) return;
    if (territory && territory.ownerId === player.id) {
      showMsg('Dieses Gebiet zahlt bereits an dich!', 'info');
      return;
    }
    if (rank.level < 1) {
      sidAudio.error();
      showMsg('Der Besitzer lacht dich aus! Du brauchst mindestens Rang „Kleinganove“ (100 Pkt.).', 'bad');
      return;
    }
    // Wenn rivalisierende Bande kassiert -> Bandenkrieg!
    if (territory && territory.ownerId !== player.id) {
      const rival = state.players.find((p) => p.id === territory.ownerId);
      sidAudio.siren();
      onStartCombat({
        name: `Wachen von ${rival?.name ?? 'Rivale'}`,
        type: 'rival',
        hp: 55 + (rival ? Math.min(80, rival.gangPower) : 20),
        maxHp: 55 + (rival ? Math.min(80, rival.gangPower) : 20),
        power: 16 + (rival ? Math.min(40, Math.round(rival.gangPower * 0.5)) : 10),
        count: 2,
        rivalPlayerId: rival?.id,
        rewardCash: (loc.baseProtectionIncome ?? 350) * 2,
        rewardPoints: 220,
        wantedGain: 15,
        locationId,
        onWinAction: 'extort_takeover',
      });
      return;
    }

    const power = getCombatPower(player);
    const needed = locationId === 'casino' ? 42 : locationId === 'jeweler' ? 30 : 14;
    const chance = Math.min(0.92, Math.max(0.22, 0.45 + (power - needed) * 0.02));
    if (Math.random() < chance) {
      const income = loc.baseProtectionIncome ?? 350;
      sidAudio.cash();
      onUpdatePlayer(
        (p) => ({
          ...p,
          cash: p.cash + Math.round(income * 0.5),
          points: p.points + 140,
          wanted: Math.min(100, p.wanted + 12),
          crimesCommitted: p.crimesCommitted + 1,
        }),
        `${player.name} erpresst ${loc.shortName} erfolgreich! +${formatMoney(income)}/Monat Schutzgeld.`,
        'good',
        (s) => ({
          ...s,
          territories: {
            ...s.territories,
            [locationId]: { ownerId: player.id, type: 'protection', income },
          },
        })
      );
      showMsg(`Erfolg! ${loc.shortName} zahlt ab sofort ${formatMoney(income)} pro Monat (+${formatMoney(Math.round(income * 0.5))} Anzahlung).`, 'good');
    } else {
      sidAudio.siren();
      onStartCombat({
        name: `Laden-Wachschutz (${loc.shortName})`,
        type: 'guard',
        hp: 45 + Math.round(needed * 0.8),
        maxHp: 45 + Math.round(needed * 0.8),
        power: 12 + Math.round(needed * 0.35),
        count: 2,
        rewardCash: loc.baseProtectionIncome ?? 350,
        rewardPoints: 160,
        wantedGain: 16,
        locationId,
        onWinAction: 'extort_takeover',
      });
    }
  };

  const handleBuyProperty = () => {
    if (!loc.buyable || !loc.buyPrice || !loc.propertyIncome) return;
    if (territory?.ownerId === player.id && territory.type === 'owned') {
      showMsg('Diese Immobilie gehört dir bereits.', 'info');
      return;
    }
    if (player.cash < loc.buyPrice) {
      sidAudio.error();
      showMsg(`Nicht genug Bargeld! Benötigt: ${formatMoney(loc.buyPrice)}.`, 'bad');
      return;
    }
    sidAudio.fanfare();
    onUpdatePlayer(
      (p) => ({
        ...p,
        cash: p.cash - loc.buyPrice!,
        points: p.points + 550,
      }),
      `${player.name} kauft ${loc.name} für ${formatMoney(loc.buyPrice)}! (+${formatMoney(loc.propertyIncome)}/Mon.)`,
      'good',
      (s) => ({
        ...s,
        territories: {
          ...s.territories,
          [locationId]: { ownerId: player.id, type: 'owned', income: loc.propertyIncome! },
        },
      })
    );
    showMsg(`Gekauft! ${loc.name} bringt nun ${formatMoney(loc.propertyIncome)}/Monat legales Einkommen.`, 'good');
  };

  const handlePickpocket = (placeLabel: string) => {
    if (state.actionsTakenThisTurn >= 3) {
      sidAudio.error();
      showMsg('Du warst diesen Monat schon genug aktiv. Beende deine Runde oder ziehe weiter.', 'bad');
      return;
    }
    const successChance = Math.min(0.86, 0.62 + rank.level * 0.03 - (state.difficulty === 'hard' ? 0.08 : 0));
    if (Math.random() < successChance) {
      const loot = randInt(55, 165 + rank.level * 22);
      const pts = randInt(32, 60);
      sidAudio.cash();
      onUpdatePlayer(
        (p) => ({
          ...p,
          cash: p.cash + loot,
          points: p.points + pts,
          wanted: Math.min(100, p.wanted + 4),
          crimesCommitted: p.crimesCommitted + 1,
        }),
        `${player.name} erleichtert Passanten (${placeLabel}) um ${formatMoney(loot)} (+${pts} Pkt.).`,
        'good',
        (s) => ({ ...s, actionsTakenThisTurn: s.actionsTakenThisTurn + 1 })
      );
      showMsg(`Treffer! ${formatMoney(loot)} erbeutet (+${pts} Punkte).`, 'good');
    } else {
      sidAudio.siren();
      onTriggerArrest(`Taschendiebstahl (${placeLabel})`, 1);
    }
  };

  const handleBuyBooze = (unitPrice: number, qty: number) => {
    const space = maxCargo - player.booze;
    if (space <= 0) {
      sidAudio.error();
      showMsg(`Kein Platz! Maximal ${maxCargo} Fässer (kaufe ein besseres Auto!).`, 'bad');
      return;
    }
    const actual = Math.min(qty, space, Math.floor(player.cash / unitPrice));
    if (actual <= 0) {
      sidAudio.error();
      showMsg(`Zu wenig Bargeld für ein Fass (${formatMoney(unitPrice)}).`, 'bad');
      return;
    }
    sidAudio.cash();
    const cost = actual * unitPrice;
    onUpdatePlayer(
      (p) => ({ ...p, cash: p.cash - cost, booze: p.booze + actual }),
      `${player.name} lädt ${actual} Fass Whisky für ${formatMoney(cost)}.`,
      'info'
    );
    showMsg(`${actual} Fass Whisky gekauft (${formatMoney(cost)}).`, 'good');
  };

  const handleSellBooze = (unitPrice: number) => {
    if (player.booze <= 0) {
      sidAudio.error();
      showMsg('Du hast keinen Schmuggel-Alkohol dabei.', 'bad');
      return;
    }
    const qty = player.booze;
    const rev = qty * unitPrice;
    const pts = qty * 18;
    sidAudio.cash();
    onUpdatePlayer(
      (p) => ({
        ...p,
        cash: p.cash + rev,
        booze: 0,
        points: p.points + pts,
        wanted: Math.min(100, p.wanted + Math.min(10, qty)),
        crimesCommitted: p.crimesCommitted + 1,
      }),
      `${player.name} verkauft ${qty} Fass Whisky für ${formatMoney(rev)} (+${pts} Pkt.).`,
      'good'
    );
    showMsg(`${qty} Fass verkauft! Gewinn: ${formatMoney(rev)} (+${pts} Pkt.).`, 'good');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={loc.name}
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#0E0E1A] border-2 border-[#706DEB] text-zinc-100">
        {/* Kopfzeile */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#706DEB]">
          <div className="min-w-0">
            <h2 className="font-c64 text-xs sm:text-sm text-[#EDF171] truncate">
              {loc.name}
            </h2>
            <p className="font-term text-xs text-[#75CEC8] truncate mt-0.5">
              {loc.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onClose();
            }}
            className="min-h-[40px] min-w-[44px] px-3 bg-black text-white border border-white font-term text-xs font-bold hover:bg-[#EDF171] hover:text-black cursor-pointer shrink-0 whitespace-nowrap"
          >
            ESC ✕
          </button>
        </div>

        {/* VIC-II Pixel-Art Szene */}
        <div className="w-full border-b-2 border-[#2E2C9B] bg-black relative">
          <canvas
            ref={canvasRef}
            width={160}
            height={56}
            className="w-full h-28 sm:h-36 object-cover block pixelated"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 bg-black/90 border-t border-[#4A4A4A] text-xs font-term">
            <span>
              Bar: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong>
              {player.fakeCash > 0 && (
                <span className="text-[#8E3C97] ml-2">
                  Blüten: {formatMoney(player.fakeCash)}
                </span>
              )}
            </span>
            <span>
              Whisky: <strong className="text-[#EDF171]">{player.booze}/{maxCargo}</strong>
              {' · '}Kampf: <strong className="text-[#75CEC8]">{getCombatPower(player)}</strong>
            </span>
            {owner && territory && (
              <span style={{ color: owner.color }}>
                {territory.type === 'owned' ? 'Besitzer' : 'Schutzgeld'}: {owner.name}
              </span>
            )}
          </div>
        </div>

        {/* Feedback-Zeile */}
        {feedback && (
          <div
            className={`px-4 py-2 text-xs sm:text-sm font-term border-b border-[#4A4A4A] ${
              feedback.tone === 'good'
                ? 'bg-[#193A18] text-[#A9FF9F]'
                : feedback.tone === 'bad'
                ? 'bg-[#3D171A] text-[#C46C71]'
                : 'bg-[#1B1B36] text-[#EDF171]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Orts-Inhalt */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3 font-term text-sm">
          {/* === BANK === */}
          {locationId === 'bank' && (
            <>
              <div className="flex items-center justify-between bg-black border border-[#4A4A4A] p-3">
                <span>Kontostand (2,5% Zinsen/Monat):</span>
                <strong className="text-[#EDF171] text-base">{formatMoney(player.bankBalance)}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs text-[#B2B2B2]">Betrag ($):</label>
                <input
                  type="number"
                  min={50}
                  step={100}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-28 bg-black border border-[#706DEB] px-2 py-2 text-white text-sm"
                />
                <ActionBtn
                  label="Einzahlen"
                  onClick={() => {
                    const amt = Math.min(parsedAmount, player.cash);
                    if (amt <= 0) {
                      sidAudio.error();
                      showMsg('Kein Bargeld zum Einzahlen.', 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - amt, bankBalance: p.bankBalance + amt }),
                      `${player.name} zahlt ${formatMoney(amt)} auf der Bank ein.`,
                      'info'
                    );
                    showMsg(`${formatMoney(amt)} sicher eingezahlt.`, 'good');
                  }}
                />
                <ActionBtn
                  label="Abheben"
                  onClick={() => {
                    const amt = Math.min(parsedAmount, player.bankBalance);
                    if (amt <= 0) {
                      sidAudio.error();
                      showMsg('Kein Guthaben auf dem Konto.', 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash + amt, bankBalance: p.bankBalance - amt }),
                      `${player.name} hebt ${formatMoney(amt)} ab.`,
                      'info'
                    );
                    showMsg(`${formatMoney(amt)} abgehoben.`, 'good');
                  }}
                />
                <ActionBtn
                  label="Alles einzahlen"
                  tone="muted"
                  onClick={() => {
                    if (player.cash <= 0) return;
                    const amt = player.cash;
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: 0, bankBalance: p.bankBalance + amt }),
                      `${player.name} zahlt ${formatMoney(amt)} ein.`,
                      'info'
                    );
                    showMsg(`${formatMoney(amt)} eingezahlt.`, 'good');
                  }}
                />
              </div>
              <div className="border-t border-[#2E2C9B] pt-3 mt-1 flex flex-col gap-2">
                <div className="text-xs text-[#C46C71] font-semibold">
                  ILLEGALE AKTIONEN (POLIZEIALARM!)
                </div>
                <ActionBtn
                  label="BANKÜBERFALL! (Tresor knacken · ab Rang Einbrecher)"
                  tone="danger"
                  onClick={() => {
                    if (rank.level < 3) {
                      sidAudio.error();
                      showMsg('Zu gefährlich! Mindestens Rang „Einbrecher“ (500 Pkt.) nötig.', 'bad');
                      return;
                    }
                    sidAudio.siren();
                    onStartCombat({
                      name: 'Bank-Wachmannschaft & Polizei',
                      type: 'police',
                      hp: state.difficulty === 'hard' ? 145 : 115,
                      maxHp: state.difficulty === 'hard' ? 145 : 115,
                      power: state.difficulty === 'hard' ? 38 : 28,
                      count: 4,
                      rewardCash: randInt(2800, 6200),
                      rewardPoints: 520,
                      wantedGain: 32,
                      onWinAction: 'bank_heist',
                    });
                  }}
                />
              </div>
            </>
          )}

          {/* === KREDIT-HAI === */}
          {locationId === 'loanshark' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="bg-black border border-[#4A4A4A] p-3">
                  <div className="text-xs text-[#B2B2B2]">Deine Schulden ({Math.round(LOAN_INTEREST_RATE * 100)}%/Mon.)</div>
                  <div className="text-base font-bold text-[#C46C71]">{formatMoney(player.loanAmount)}</div>
                  {player.loanAmount > 0 && (
                    <div className="text-xs text-[#EDF171] mt-0.5">
                      Frist: noch {player.loanRoundsLeft} Runden bis Pfändung!
                    </div>
                  )}
                </div>
                <div className="bg-black border border-[#4A4A4A] p-3">
                  <div className="text-xs text-[#B2B2B2]">Deine Anlage ({Math.round(INVESTMENT_INTEREST_RATE * 100)}%/Mon.)</div>
                  <div className="text-base font-bold text-[#A9FF9F]">{formatMoney(player.loanInvestment)}</div>
                  <div className="text-xs text-[#75CEC8] mt-0.5">
                    +{formatMoney(Math.round(player.loanInvestment * INVESTMENT_INTEREST_RATE))}/Mon. passiv
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs text-[#B2B2B2]">Summe ($):</label>
                <input
                  type="number"
                  min={100}
                  step={250}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-28 bg-black border border-[#706DEB] px-2 py-2 text-white text-sm"
                />
                <ActionBtn
                  label={`Kredit aufnehmen (${LOAN_DEADLINE_ROUNDS} Rnd.)`}
                  tone="warn"
                  onClick={() => {
                    const maxLoan = 1200 + rank.level * 1200;
                    if (player.loanAmount + parsedAmount > maxLoan) {
                      sidAudio.error();
                      showMsg(`Tony gibt dir maximal ${formatMoney(maxLoan)} Kredit auf deinem Rang!`, 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        cash: p.cash + parsedAmount,
                        loanAmount: p.loanAmount + parsedAmount,
                        loanRoundsLeft: p.loanRoundsLeft > 0 ? p.loanRoundsLeft : LOAN_DEADLINE_ROUNDS,
                      }),
                      `${player.name} leiht sich ${formatMoney(parsedAmount)} bei Kredit-Hai Tony.`,
                      'warn'
                    );
                    showMsg(`Tony zählt ${formatMoney(parsedAmount)} auf den Tisch. Zahle binnen ${LOAN_DEADLINE_ROUNDS} Runden zurück!`, 'info');
                  }}
                />
                <ActionBtn
                  label="Schulden tilgen"
                  onClick={() => {
                    if (player.loanAmount <= 0) return;
                    const pay = Math.min(parsedAmount, player.loanAmount, player.cash);
                    if (pay <= 0) {
                      sidAudio.error();
                      showMsg('Nicht genug Bargeld.', 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => {
                        const rem = p.loanAmount - pay;
                        return {
                          ...p,
                          cash: p.cash - pay,
                          loanAmount: rem,
                          loanRoundsLeft: rem <= 0 ? 0 : p.loanRoundsLeft,
                        };
                      },
                      `${player.name} tilgt ${formatMoney(pay)} Schulden bei Tony.`,
                      'good'
                    );
                    showMsg(`${formatMoney(pay)} zurückgezahlt.`, 'good');
                  }}
                />
              </div>
              <div className="border-t border-[#2E2C9B] pt-3 flex flex-wrap gap-2">
                <ActionBtn
                  label={`Kapital anlegen (+${Math.round(INVESTMENT_INTEREST_RATE * 100)}%/Mon.)`}
                  tone="primary"
                  onClick={() => {
                    const amt = Math.min(parsedAmount, player.cash);
                    if (amt < 100) {
                      sidAudio.error();
                      showMsg('Mindestens $100 Bargeld anlegen.', 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        cash: p.cash - amt,
                        loanInvestment: p.loanInvestment + amt,
                        points: p.points + Math.round(amt / 40),
                      }),
                      `${player.name} investiert ${formatMoney(amt)} in Tonys Kreditgeschäft.`,
                      'good'
                    );
                    showMsg(`${formatMoney(amt)} angelegt! Bringt jeden Monat satte Zinsen.`, 'good');
                  }}
                />
                <ActionBtn
                  label="Anlage auszahlen"
                  tone="muted"
                  onClick={() => {
                    const amt = Math.min(parsedAmount, player.loanInvestment);
                    if (amt <= 0) return;
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        cash: p.cash + amt,
                        loanInvestment: p.loanInvestment - amt,
                      }),
                      `${player.name} zieht ${formatMoney(amt)} aus Kreditgeschäften ab.`,
                      'info'
                    );
                    showMsg(`${formatMoney(amt)} ausgezahlt.`, 'good');
                  }}
                />
              </div>
            </>
          )}

          {/* === WAFFENLADEN === */}
          {locationId === 'weapons' && (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[#75CEC8]">
                Aktuelle Waffe: <strong className="text-white">{weapon.name}</strong> (Stärke {weapon.power})
                {' · '}Schutzweste: <strong className="text-white">{player.armorVest ? 'JA' : 'NEIN'}</strong>
                {' · '}Dynamit: <strong className="text-white">{player.dynamite}</strong>
              </div>
              {WEAPONS.filter((w) => w.price > 0).map((w) => {
                const owned = player.weaponId === w.id;
                const locked = rank.level < w.minRank;
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 bg-black border border-[#4A4A4A] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white">
                        {w.name}{' '}
                        <span className="text-xs text-[#EDF171]">(ATK +{w.power})</span>
                      </div>
                      <div className="text-xs text-[#B2B2B2]">{w.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={owned || locked || player.cash < w.price}
                      onClick={() => {
                        sidAudio.gunshot(w.id === 'tommy');
                        onUpdatePlayer(
                          (p) => ({
                            ...p,
                            cash: p.cash - w.price,
                            weaponId: w.id,
                            points: p.points + 35,
                          }),
                          `${player.name} kauft ${w.name} bei Waffen-Joe.`,
                          'good'
                        );
                        showMsg(`${w.name} ausgerüstet!`, 'good');
                      }}
                      className={`min-h-[40px] px-3 text-xs font-bold border shrink-0 whitespace-nowrap ${
                        owned
                          ? 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                          : locked || player.cash < w.price
                          ? 'bg-[#1a1a1a] text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                          : 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
                      }`}
                    >
                      {owned ? 'AKTIV' : locked ? `RANG ${w.minRank}` : formatMoney(w.price)}
                    </button>
                  </div>
                );
              })}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#2E2C9B]">
                <ActionBtn
                  label={player.armorVest ? 'Weste: VORHANDEN' : 'Schutzweste ($750)'}
                  disabled={player.armorVest || player.cash < 750}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 750, armorVest: true }),
                      `${player.name} kauft eine kugelsichere Weste.`,
                      'good'
                    );
                    showMsg('Schutzweste angelegt (+14 Kampfkraft).', 'good');
                  }}
                />
                <ActionBtn
                  label={`Dynamit ($450) [${player.dynamite}]`}
                  disabled={player.cash < 450 || player.dynamite >= 5}
                  tone="warn"
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 450, dynamite: p.dynamite + 1 }),
                      `${player.name} kauft eine Stange Dynamit.`,
                      'warn'
                    );
                    showMsg('Dynamit gekauft! Im Gefecht extrem durchschlagskräftig.', 'good');
                  }}
                />
                <ActionBtn
                  label={`Banden-Waffe ($380)`}
                  disabled={player.cash < 380 || player.gangWeapons >= player.gangCount}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 380, gangWeapons: p.gangWeapons + 1 }),
                      `${player.name} bewaffnet ein Gang-Mitglied (+8 ATK).`,
                      'good'
                    );
                    showMsg(`Banden-Bewaffnung: ${player.gangWeapons + 1}/${player.gangCount}.`, 'good');
                  }}
                />
              </div>
            </div>
          )}

          {/* === AUTOHÄNDLER === */}
          {locationId === 'garage' && (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[#75CEC8]">
                Aktueller Wagen:{' '}
                <strong className="text-white">
                  {car ? `${car.name} (${player.carCondition}% Zustand)` : 'Zu Fuß (4 Felder)'}
                </strong>
              </div>
              {CARS.map((c) => {
                const owned = player.carId === c.id;
                const tradeIn = car ? Math.round(car.price * 0.45) : 0;
                const finalPrice = Math.max(0, c.price - (owned ? 0 : tradeIn));
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 bg-black border border-[#4A4A4A] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white">
                        {c.name}{' '}
                        <span className="text-xs text-[#75CEC8]">
                          ({c.moves} Felder · +{c.cargo} Fass · Panzer {c.armor})
                        </span>
                      </div>
                      <div className="text-xs text-[#B2B2B2]">{c.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={owned || player.cash < finalPrice}
                      onClick={() => {
                        sidAudio.cash();
                        onUpdatePlayer(
                          (p) => ({
                            ...p,
                            cash: p.cash - finalPrice,
                            carId: c.id,
                            carCondition: 100,
                            movesLeft: Math.max(p.movesLeft, Math.min(c.moves, p.movesLeft + 3)),
                            points: p.points + 60,
                          }),
                          `${player.name} fährt jetzt einen ${c.name}!`,
                          'good'
                        );
                        showMsg(`${c.name} gekauft! (Inzahlungnahme: ${formatMoney(tradeIn)})`, 'good');
                      }}
                      className={`min-h-[40px] px-3 text-xs font-bold border shrink-0 whitespace-nowrap ${
                        owned
                          ? 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                          : player.cash < finalPrice
                          ? 'bg-[#1a1a1a] text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                          : 'bg-[#75CEC8] text-black border-white hover:bg-white cursor-pointer'
                      }`}
                    >
                      {owned ? 'IN GARAGE' : formatMoney(finalPrice)}
                    </button>
                  </div>
                );
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#2E2C9B]">
                <ActionBtn
                  label={`Wagen reparieren (${car ? formatMoney(Math.max(100, (100 - player.carCondition) * 8)) : '-'})`}
                  disabled={!car || player.carCondition >= 100}
                  onClick={() => {
                    const cost = Math.max(100, (100 - player.carCondition) * 8);
                    if (player.cash < cost) {
                      sidAudio.error();
                      showMsg('Nicht genug Bargeld.', 'bad');
                      return;
                    }
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - cost, carCondition: 100 }),
                      `${player.name} lässt seinen Wagen reparieren.`,
                      'info'
                    );
                    showMsg('Wagen wieder bei 100% Zustand!', 'good');
                  }}
                />
                <ActionBtn
                  label="Auto klauen (Risiko!)"
                  tone="danger"
                  onClick={() => {
                    if (Math.random() < 0.42 + rank.level * 0.03) {
                      const stolen = CARS[Math.random() < 0.72 ? 0 : 1];
                      sidAudio.stepMove(true);
                      onUpdatePlayer(
                        (p) => ({
                          ...p,
                          carId: stolen.id,
                          carCondition: randInt(60, 88),
                          points: p.points + 95,
                          wanted: Math.min(100, p.wanted + 18),
                          crimesCommitted: p.crimesCommitted + 1,
                        }),
                        `${player.name} klaut einen ${stolen.name} vom Hof!`,
                        'good'
                      );
                      showMsg(`Geklaut! Du fährst jetzt einen ${stolen.name}!`, 'good');
                    } else {
                      sidAudio.siren();
                      onTriggerArrest('Autodiebstahl bei Mike', 2);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {/* === KNEIPE BLAUER ENGEL === */}
          {locationId === 'pub_angel' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#EDF171]">
                    Whisky-Ankauf: {formatMoney(state.market.pubSell)} / Fass
                  </div>
                  <div className="text-xs text-[#B2B2B2]">
                    Du hast {player.booze} Fass geladen.
                  </div>
                </div>
                <ActionBtn
                  label={`Alle verkaufen (${formatMoney(player.booze * state.market.pubSell)})`}
                  disabled={player.booze <= 0}
                  tone="primary"
                  onClick={() => handleSellBooze(state.market.pubSell)}
                />
              </div>

              <div className="text-xs text-[#75CEC8] font-semibold mt-1">
                BANDE ANHEUERN (Aktuell: {player.gangCount} Mann · Gage: {formatMoney(player.gangWages)}/Mon.)
              </div>
              <div className="flex flex-col gap-1.5">
                {GANG_ROLES.map((g) => {
                  const locked = rank.level < g.minRank;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 bg-black border border-[#4A4A4A] p-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white">
                          {g.name}{' '}
                          <span className="text-xs text-[#A9FF9F]">(+{g.power} ATK)</span>
                        </div>
                        <div className="text-xs text-[#B2B2B2]">
                          {g.desc} · Gage {formatMoney(g.monthlyWage)}/Mon.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked || player.cash < g.hireCost || player.gangCount >= 12}
                        onClick={() => {
                          sidAudio.cash();
                          onUpdatePlayer(
                            (p) => ({
                              ...p,
                              cash: p.cash - g.hireCost,
                              gangCount: p.gangCount + 1,
                              gangPower: p.gangPower + g.power,
                              gangWages: p.gangWages + g.monthlyWage,
                              points: p.points + 45,
                            }),
                            `${player.name} heuert einen ${g.name} an.`,
                            'good'
                          );
                          showMsg(`${g.name} verstärkt deine Bande!`, 'good');
                        }}
                        className={`min-h-[40px] px-3 text-xs font-bold border shrink-0 whitespace-nowrap ${
                          locked || player.cash < g.hireCost || player.gangCount >= 12
                            ? 'bg-[#1a1a1a] text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                            : 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
                        }`}
                      >
                        {locked ? `RANG ${g.minRank}` : formatMoney(g.hireCost)}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#2E2C9B]">
                <ActionBtn
                  label="Gelegenheitsjob ($90–$180)"
                  onClick={() => handlePickpocket('Kneipen-Auftrag')}
                />
                <ActionBtn
                  label="Tipp kaufen ($150)"
                  tone="muted"
                  disabled={player.cash < 150}
                  onClick={() => {
                    sidAudio.keyClick();
                    const tip = state.armoredCar.active
                      ? `Flüsterstimme: „Der Geldtransporter (${formatMoney(state.armoredCar.loot ?? 5000)}) steht bei Feld ${state.armoredCar.x + 1}/${state.armoredCar.y + 1}!“`
                      : `Flüsterstimme: „Am Hafen kostet Whisky ${formatMoney(state.market.harborBuy)}, im Casino zahlen sie ${formatMoney(state.market.casinoSell)}!“`;
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 150 }),
                      `${player.name} kauft Informationen in der Kneipe.`,
                      'info'
                    );
                    showMsg(tip, 'info');
                  }}
                />
                <ActionBtn
                  label="Schutzgeld fordern"
                  tone="warn"
                  onClick={handleExtort}
                />
              </div>
              <ActionBtn
                label={`Kneipe kaufen (${formatMoney(loc.buyPrice ?? 8500)} · +${formatMoney(loc.propertyIncome ?? 700)}/Mon.)`}
                tone="muted"
                onClick={handleBuyProperty}
              />
            </>
          )}

          {/* === HAFEN-DESTILLE === */}
          {locationId === 'harbor_bar' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3">
                <div className="text-base font-bold text-[#A9FF9F]">
                  Schwarzmarkt-Whisky: {formatMoney(state.market.harborBuy)} / Fass
                </div>
                <div className="text-xs text-[#B2B2B2] mt-1">
                  Tipp: Im Blauen Engel bekommst du heute {formatMoney(state.market.pubSell)}/Fass,
                  im Grand Casino {formatMoney(state.market.casinoSell)}/Fass!
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <ActionBtn label="+1 Fass" onClick={() => handleBuyBooze(state.market.harborBuy, 1)} />
                <ActionBtn label="+4 Fässer" onClick={() => handleBuyBooze(state.market.harborBuy, 4)} />
                <ActionBtn
                  label="Voll laden"
                  tone="primary"
                  onClick={() => handleBuyBooze(state.market.harborBuy, maxCargo)}
                />
              </div>
            </>
          )}

          {/* === BAHNHOF (UNION STATION) === */}
          {locationId === 'station' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[#A9FF9F]">
                    Bahnhofskneipe Whisky: {formatMoney(state.market.stationBuy)} / Fass
                  </div>
                  <div className="text-xs text-[#B2B2B2]">
                    Laderaum: {player.booze}/{maxCargo} Fässer
                  </div>
                </div>
                <div className="flex gap-2">
                  <ActionBtn label="+1 Fass" onClick={() => handleBuyBooze(state.market.stationBuy, 1)} />
                  <ActionBtn label="Voll" onClick={() => handleBuyBooze(state.market.stationBuy, maxCargo)} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ActionBtn
                  label="Taschendiebstahl (Anfänger-Cash)"
                  tone="primary"
                  onClick={() => handlePickpocket('Union Station')}
                />
                <ActionBtn
                  label="POSTZUG ÜBERFALLEN! (ab Rang Gangster)"
                  tone="danger"
                  onClick={() => {
                    if (rank.level < 5) {
                      sidAudio.error();
                      showMsg('Erst ab Rang „Gangster“ (1.500 Pkt.) möglich!', 'bad');
                      return;
                    }
                    sidAudio.siren();
                    onStartCombat({
                      name: 'Postzug-Begleitschutz',
                      type: 'guard',
                      hp: 135,
                      maxHp: 135,
                      power: 35,
                      count: 4,
                      rewardCash: randInt(3400, 6800),
                      rewardPoints: 620,
                      wantedGain: 28,
                      onWinAction: 'train_heist',
                    });
                  }}
                />
              </div>
            </>
          )}

          {/* === U-BAHN-STATION === */}
          {locationId === 'subway' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="Taschendiebstahl im Gedränge"
                tone="primary"
                onClick={() => handlePickpocket('U-Bahn')}
              />
              <ActionBtn
                label="In den Tunneln abtauchen ($120 · -15 Fahndung)"
                disabled={player.cash < 120 || player.wanted <= 0}
                onClick={() => {
                  sidAudio.keyClick();
                  onUpdatePlayer(
                    (p) => ({
                      ...p,
                      cash: p.cash - 120,
                      wanted: Math.max(0, p.wanted - 15),
                    }),
                    `${player.name} taucht in der U-Bahn ab (-15 Fahndung).`,
                    'info'
                  );
                  showMsg('Die Streifen haben deine Spur verloren (-15 Fahndung).', 'good');
                }}
              />
              <ActionBtn
                label="Schnellfahrt zum Bahnhof ($40)"
                tone="muted"
                disabled={player.cash < 40}
                onClick={() => {
                  sidAudio.stepMove(true);
                  onUpdatePlayer(
                    (p) => ({
                      ...p,
                      cash: p.cash - 40,
                      x: LOCATIONS.station.x,
                      y: LOCATIONS.station.y,
                    }),
                    `${player.name} fährt per U-Bahn zur Union Station.`,
                    'info'
                  );
                  onClose();
                }}
              />
            </div>
          )}

          {/* === BLÜTEN-EDE === */}
          {locationId === 'forger' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs sm:text-sm text-[#B2B2B2]">
                Ede druckt feinste <strong className="text-[#A9FF9F]">Falschgeld-Blüten</strong> zum
                Drittelpreis. Wasche sie danach in den <strong className="text-white">Maxwell St. Läden</strong>!
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { cost: 200, fake: 600 },
                  { cost: 500, fake: 1500 },
                  { cost: 1000, fake: 3000 },
                ].map((pack) => (
                  <ActionBtn
                    key={pack.cost}
                    label={`${formatMoney(pack.fake)} Blüten für ${formatMoney(pack.cost)}`}
                    disabled={player.cash < pack.cost}
                    onClick={() => {
                      sidAudio.cash();
                      onUpdatePlayer(
                        (p) => ({
                          ...p,
                          cash: p.cash - pack.cost,
                          fakeCash: p.fakeCash + pack.fake,
                          wanted: Math.min(100, p.wanted + 8),
                          points: p.points + 35,
                        }),
                        `${player.name} besorgt sich ${formatMoney(pack.fake)} Blüten bei Ede.`,
                        'warn'
                      );
                      showMsg(`${formatMoney(pack.fake)} Blüten eingesteckt!`, 'good');
                    }}
                  />
                ))}
              </div>
            </>
          )}

          {/* === GRAND CASINO === */}
          {locationId === 'casino' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="SPIELSAAL BETRETEN (8-Bit Roulette & Slots)"
                tone="primary"
                onClick={() => {
                  sidAudio.enterBuilding();
                  onOpenCasino();
                }}
              />
              {player.booze > 0 && (
                <ActionBtn
                  label={`Whisky an VIP-Bar verkaufen (${formatMoney(player.booze * state.market.casinoSell)})`}
                  onClick={() => handleSellBooze(state.market.casinoSell)}
                />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#2E2C9B]">
                <ActionBtn
                  label="Casino um Schutzgeld erpressen"
                  tone="warn"
                  onClick={handleExtort}
                />
                <ActionBtn
                  label={`Casino kaufen (${formatMoney(loc.buyPrice ?? 22000)})`}
                  tone="muted"
                  onClick={handleBuyProperty}
                />
              </div>
            </div>
          )}

          {/* === HOTEL PALACE === */}
          {locationId === 'hotel' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="Suite mieten & ausruhen ($180 · +35 HP · -12 Fahndung)"
                tone="primary"
                disabled={player.cash < 180}
                onClick={() => {
                  sidAudio.fanfare();
                  onUpdatePlayer(
                    (p) => ({
                      ...p,
                      cash: p.cash - 180,
                      hp: Math.min(p.maxHp, p.hp + 35),
                      wanted: Math.max(0, p.wanted - 12),
                    }),
                    `${player.name} ruht sich im Hotel Palace aus.`,
                    'good'
                  );
                  showMsg('Erholt! +35 HP und -12 Fahndung.', 'good');
                }}
              />
              <ActionBtn
                label={`Hotel Palace kaufen (${formatMoney(loc.buyPrice ?? 14000)} · +${formatMoney(loc.propertyIncome ?? 1150)}/Mon.)`}
                tone="muted"
                onClick={handleBuyProperty}
              />
            </div>
          )}

          {/* === MAXWELL ST. LÄDEN === */}
          {locationId === 'shops' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label={`Schutzgeld eintreiben (+${formatMoney(loc.baseProtectionIncome ?? 420)}/Mon.)`}
                tone="warn"
                onClick={handleExtort}
              />
              <ActionBtn
                label={`Blüten in Läden waschen (${formatMoney(player.fakeCash)} vorhanden)`}
                disabled={player.fakeCash <= 0}
                tone="primary"
                onClick={() => {
                  const batch = Math.min(player.fakeCash, 900);
                  if (Math.random() < 0.72) {
                    const clean = Math.round(batch * 0.8);
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        fakeCash: p.fakeCash - batch,
                        cash: p.cash + clean,
                        points: p.points + 85,
                        wanted: Math.min(100, p.wanted + 10),
                        crimesCommitted: p.crimesCommitted + 1,
                      }),
                      `${player.name} wäscht ${formatMoney(batch)} Blüten zu ${formatMoney(clean)} echtem Cash!`,
                      'good'
                    );
                    showMsg(`Geschafft! ${formatMoney(clean)} echtes Geld erhalten!`, 'good');
                  } else {
                    sidAudio.siren();
                    onUpdatePlayer(
                      (p) => ({ ...p, fakeCash: 0 }),
                      `${player.name} flog mit Falschgeld auf!`,
                      'bad'
                    );
                    onTriggerArrest('Inverkehrbringen von Falschgeld', 2);
                  }
                }}
              />
              <ActionBtn
                label="Kasse plündern (Kleiner Ladenraub)"
                onClick={() => handlePickpocket('Maxwell Street')}
              />
            </div>
          )}

          {/* === JUWELIER === */}
          {locationId === 'jeweler' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="EINBRUCH BEIM JUWELIER (ab Rang Taschendieb)"
                tone="danger"
                onClick={() => {
                  if (rank.level < 2) {
                    sidAudio.error();
                    showMsg('Mindestens Rang „Taschendieb“ (250 Pkt.) erforderlich!', 'bad');
                    return;
                  }
                  sidAudio.siren();
                  onStartCombat({
                    name: 'Juwelier-Sicherheitsdienst',
                    type: 'guard',
                    hp: 72,
                    maxHp: 72,
                    power: 21,
                    count: 2,
                    rewardCash: randInt(1100, 2600),
                    rewardPoints: 290,
                    wantedGain: 20,
                    onWinAction: 'jeweler_heist',
                  });
                }}
              />
              <ActionBtn
                label={`Schutzgeld erpressen (+${formatMoney(loc.baseProtectionIncome ?? 480)}/Mon.)`}
                tone="warn"
                onClick={handleExtort}
              />
            </div>
          )}

          {/* === POLIZEIPRÄSIDIUM === */}
          {locationId === 'police' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3">
                <div>
                  Dein Fahndungslevel:{' '}
                  <strong className={player.wanted > 50 ? 'text-[#C46C71]' : 'text-[#EDF171]'}>
                    {player.wanted}%
                  </strong>
                </div>
                <div className="text-xs text-[#B2B2B2] mt-1">
                  Die Polizei in Chicago ist käuflich — solange der Umschlag dick genug ist.
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ActionBtn
                  label="Streifenpolizist bestechen ($300 · -25%)"
                  disabled={player.cash < 300 || player.wanted <= 0}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        cash: p.cash - 300,
                        wanted: Math.max(0, p.wanted - 25),
                      }),
                      `${player.name} schmiert einen Beamten (-25% Fahndung).`,
                      'good'
                    );
                    showMsg('„Wir haben nichts gesehen, Boss.“ (-25% Fahndung)', 'good');
                  }}
                />
                <ActionBtn
                  label="Polizeichef schmieren ($950 · Akte sauber!)"
                  tone="primary"
                  disabled={player.cash < 950 || player.wanted <= 0}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({
                        ...p,
                        cash: p.cash - 950,
                        wanted: 0,
                        points: p.points + 40,
                      }),
                      `${player.name} lässt seine Akte beim Polizeichef verschwinden!`,
                      'good'
                    );
                    showMsg('Alle Haftbefehle wurden geschreddert (0% Fahndung).', 'good');
                  }}
                />
              </div>
            </>
          )}

          {/* === KRANKENHAUS === */}
          {locationId === 'hospital' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3">
                Gesundheit:{' '}
                <strong className={player.hp < 40 ? 'text-[#C46C71]' : 'text-[#A9FF9F]'}>
                  {player.hp} / {player.maxHp} HP
                </strong>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ActionBtn
                  label="Verbandszeug ($140 · +30 HP)"
                  disabled={player.cash < 140 || player.hp >= player.maxHp}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 140, hp: Math.min(p.maxHp, p.hp + 30) }),
                      `${player.name} lässt seine Wunden verbinden.`,
                      'good'
                    );
                    showMsg('+30 HP wiederhergestellt.', 'good');
                  }}
                />
                <ActionBtn
                  label={`Vollständige Heilung (${formatMoney(Math.max(180, (player.maxHp - player.hp) * 6))})`}
                  tone="primary"
                  disabled={player.hp >= player.maxHp}
                  onClick={() => {
                    const cost = Math.max(180, (player.maxHp - player.hp) * 6);
                    if (player.cash < cost) {
                      sidAudio.error();
                      showMsg('Nicht genug Bargeld für die OP!', 'bad');
                      return;
                    }
                    sidAudio.fanfare();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - cost, hp: p.maxHp }),
                      `${player.name} wird im St. Mercy komplett geheilt.`,
                      'good'
                    );
                    showMsg('Wieder topfit (100/100 HP)!', 'good');
                  }}
                />
              </div>
            </>
          )}

          {/* === RATHAUS (BÜRGERMEISTER) === */}
          {locationId === 'cityhall' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs sm:text-sm">
                <p className="text-white font-semibold">
                  Sitz des Bürgermeisters von Chicago
                </p>
                <p className="text-[#B2B2B2] mt-1">
                  Um das Spiel als <strong className="text-[#EDF171]">Chef der Unterwelt</strong> vorzeitig
                  zu gewinnen, musst du den Bürgermeister ausschalten, den Geldtransporter knacken und
                  8.500 Punkte erreichen.
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs">
                  <span className={rank.level >= 9 ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{rank.level >= 9 ? 'X' : ' '}] Rang Chef d. Unterwelt ({player.points}/8.500)
                  </span>
                  <span className={player.robbedArmoredCar ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{player.robbedArmoredCar ? 'X' : ' '}] Geldtransporter
                  </span>
                  <span className={player.eliminatedMayor ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{player.eliminatedMayor ? 'X' : ' '}] Bürgermeister
                  </span>
                </div>
              </div>
              <ActionBtn
                label={
                  player.eliminatedMayor
                    ? 'BÜRGERMEISTER BEREITS AUSGESCHALTET ✓'
                    : 'ATTENTAT AUF DEN BÜRGERMEISTER (ab Rang Pate!)'
                }
                tone="danger"
                disabled={player.eliminatedMayor}
                onClick={() => {
                  if (rank.level < 7) {
                    sidAudio.error();
                    showMsg('Zu wenig Einfluss! Erst ab Rang „Pate“ (4.000 Pkt.) möglich.', 'bad');
                    return;
                  }
                  sidAudio.siren();
                  onStartCombat({
                    name: 'Bürgermeister & Leibgarde',
                    type: 'mayor',
                    hp: state.difficulty === 'hard' ? 240 : 195,
                    maxHp: state.difficulty === 'hard' ? 240 : 195,
                    power: state.difficulty === 'hard' ? 52 : 42,
                    count: 5,
                    rewardCash: 7500,
                    rewardPoints: 1800,
                    wantedGain: 50,
                    onWinAction: 'mayor_hit',
                  });
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface ActionBtnProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'primary' | 'warn' | 'danger' | 'muted';
}

const ActionBtn: React.FC<ActionBtnProps> = ({
  label,
  onClick,
  disabled,
  tone = 'default',
}) => {
  const styles = disabled
    ? 'bg-[#17171d] text-[#6a6a75] border-[#3a3a45] cursor-not-allowed'
    : tone === 'primary'
    ? 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
    : tone === 'danger'
    ? 'bg-[#813338] text-white border-[#C46C71] hover:bg-[#C46C71] hover:text-black cursor-pointer'
    : tone === 'warn'
    ? 'bg-[#8E5029] text-white border-[#EDF171] hover:bg-[#EDF171] hover:text-black cursor-pointer'
    : tone === 'muted'
    ? 'bg-black text-[#B2B2B2] border-[#4A4A4A] hover:border-white hover:text-white cursor-pointer'
    : 'bg-[#2E2C9B] text-white border-[#706DEB] hover:bg-[#706DEB] cursor-pointer';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[44px] px-3 py-2 font-term text-xs font-semibold border transition-colors text-center ${styles}`}
    >
      {label}
    </button>
  );
};
