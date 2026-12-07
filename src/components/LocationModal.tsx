import React, { useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { drawLocationScene } from '../canvas/pixelArt';
import {
  CARS,
  GANG_ROLES,
  GOOD_IDS,
  GOODS,
  HIDEOUT_UPGRADES,
  INVESTMENT_INTEREST_RATE,
  LOAN_DEADLINE_ROUNDS,
  LOAN_INTEREST_RATE,
  LOCATIONS,
  SPECIALISTS,
  WEAPONS,
} from '../game/constants';
import {
  advanceContracts,
  formatMoney,
  getCar,
  getCombatPower,
  getMaxCargo,
  getRank,
  getTotalGoods,
  getWeapon,
  hasSpecialist,
  hasUpgrade,
  randInt,
} from '../game/engine';
import {
  BAR_JOB_CATEGORIES,
  BAR_RETURN_BONUS_MULT,
  getBarTrustTier,
} from '../game/barJobs';
import { getActiveSupplyChains } from '../game/meta';
import type {
  ActiveBarJob,
  CombatEnemy,
  GameState,
  GoodId,
  HeistPlanState,
  LocationId,
  Player,
  PriceTrend,
  ShaftHeistState,
} from '../game/types';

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
  onStartHeistPlan: (plan: HeistPlanState) => void;
  onStartPress: (cost: number, baseFake: number) => void;
  onStartBoat: (depositCost: number) => void;
  onStartSniper: (rewardCash: number, rewardPoints: number, fallbackEnemy: CombatEnemy) => void;
  onStartPubJob: () => void;
  onStartShaftHeist: (heist: ShaftHeistState) => void;
  onOpenBarBoard: (barId: 'pub_angel' | 'harbor_bar') => void;
  onOpenCasino: () => void;
  onTriggerArrest: (charge: string, baseSentence: number) => void;
}

function trendLabel(trend: PriceTrend): { text: string; cls: string } {
  switch (trend) {
    case 'boom':
      return { text: 'BOOM ↑↑', cls: 'text-[#A9FF9F]' };
    case 'up':
      return { text: '↑', cls: 'text-[#A9FF9F]' };
    case 'low':
      return { text: 'TIEF ↓↓', cls: 'text-[#75CEC8]' };
    case 'down':
      return { text: '↓', cls: 'text-[#C46C71]' };
    default:
      return { text: '—', cls: 'text-[#7B7B7B]' };
  }
}

export const LocationModal: React.FC<LocationModalProps> = ({
  state,
  locationId,
  onClose,
  onUpdatePlayer,
  onStartCombat,
  onStartHeistPlan,
  onStartPress,
  onStartBoat,
  onStartSniper,
  onStartPubJob,
  onStartShaftHeist,
  onOpenBarBoard,
  onOpenCasino,
  onTriggerArrest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(null);
  const [amountInput, setAmountInput] = useState<string>('500');
  const [completedJobChoiceUid, setCompletedJobChoiceUid] = useState<string | null>(null);

  const loc = LOCATIONS[locationId];
  const player = state.players[state.currentPlayerIndex];

  const matchingBarJobs = (player.activeBarJobs ?? []).filter(
    (j) => j.status === 'active' && j.stages[j.stageIndex]?.locationId === locationId
  );
  const readyReturnBarJobs = (player.activeBarJobs ?? []).filter(
    (j) => j.status === 'return_to_bar'
  );
  const isBarHub = locationId === 'pub_angel' || locationId === 'harbor_bar';

  const applyJobStageAdvance = (job: ActiveBarJob) => {
    if (job.requiresCar && !player.carId) {
      sidAudio.error();
      showMsg('Für diesen Auftrag brauchst du ein eigenes Auto!', 'bad');
      return;
    }
    const nextIdx = job.stageIndex + 1;
    const nextStage = job.stages[nextIdx];
    sidAudio.keyClick();
    onUpdatePlayer(
      (p) => ({
        ...p,
        activeBarJobs: (p.activeBarJobs ?? []).map((j) =>
          j.uid === job.uid ? { ...j, stageIndex: nextIdx } : j
        ),
      }),
      `BAR-AUFTRAG (${job.title}): Etappe erledigt — weiter zu ${LOCATIONS[nextStage.locationId].shortName}!`,
      'info'
    );
    showMsg(`Übernommen! Weiter zu: ${LOCATIONS[nextStage.locationId].name}.`, 'good');
  };

  const resolveFinalStageAttempt = (
    job: ActiveBarJob,
    mode: 'default' | 'talk' | 'threat' | 'force' | 'bribe' | 'stealth'
  ) => {
    if (job.requiresCar && !player.carId) {
      sidAudio.error();
      showMsg('Für diesen Auftrag brauchst du ein eigenes Auto!', 'bad');
      return;
    }
    const diffRisk = job.difficulty === 'easy' ? 0.5 : job.difficulty === 'medium' ? 0.78 : 1.0;

    if (mode === 'bribe') {
      const cost = job.choiceKind === 'police_file' ? 150 : 120;
      if (player.cash < cost) {
        sidAudio.error();
        showMsg(`Nicht genug Bargeld (${formatMoney(cost)} nötig).`, 'bad');
        return;
      }
      sidAudio.cash();
      onUpdatePlayer(
        (p) => ({ ...p, cash: Math.max(0, p.cash - cost) }),
        `${player.name} schmiert Kontaktperson (${formatMoney(cost)}) für „${job.title}“.`,
        'info'
      );
      setCompletedJobChoiceUid(job.uid);
      showMsg('Diskret erledigt! Wähle jetzt Sofort-Kasse oder +25% Bar-Bonus.', 'good');
      return;
    }

    if (mode === 'talk') {
      const chance = Math.min(0.95, 0.72 + (hasSpecialist(player, 'lawyer') ? 0.18 : 0) + (job.difficulty === 'easy' ? 0.15 : 0));
      if (Math.random() > chance) {
        sidAudio.error();
        onUpdatePlayer(
          (p) => ({ ...p, wanted: Math.min(100, p.wanted + 3) }),
          `Schuldner lacht ${player.name} aus — Versuch es härter!`,
          'warn'
        );
        showMsg('Überreden gescheitert! Versuche „Drohen“ oder „Durchgreifen“.', 'bad');
        return;
      }
      sidAudio.fanfare();
      setCompletedJobChoiceUid(job.uid);
      showMsg('Schuldner zahlt freiwillig! Wähle jetzt deine Auszahlung.', 'good');
      return;
    }

    if (mode === 'threat') {
      const powerBonus = getCombatPower(player) >= 24 ? 0.14 : 0;
      const chance = Math.min(0.96, 0.8 + powerBonus + (job.difficulty === 'easy' ? 0.12 : 0));
      if (Math.random() > chance) {
        sidAudio.error();
        onUpdatePlayer(
          (p) => ({
            ...p,
            wanted: Math.min(100, p.wanted + 6),
            hp: Math.max(15, p.hp - 8),
          }),
          `Handgemenge bei „${job.title}“ (-8 HP, +6% Fahndung).`,
          'warn'
        );
        showMsg('Der Schuldner wehrt sich (-8 HP)! Greif hart durch.', 'bad');
        return;
      }
      onUpdatePlayer(
        (p) => ({ ...p, wanted: Math.min(100, p.wanted + 4) }),
        `${player.name} setzt sich mit Drohung bei „${job.title}“ durch.`,
        'info'
      );
      sidAudio.fanfare();
      setCompletedJobChoiceUid(job.uid);
      showMsg('Erfolg! Wähle jetzt Sofort-Kasse oder +25% Bar-Bonus.', 'good');
      return;
    }

    if (mode === 'force') {
      onUpdatePlayer(
        (p) => ({
          ...p,
          wanted: Math.min(100, p.wanted + 9),
          hp: Math.max(15, p.hp - (getCombatPower(p) >= 26 ? 4 : 10)),
        }),
        `${player.name} greift bei „${job.title}“ hart durch (+9% Fahndung).`,
        'warn'
      );
      sidAudio.fanfare();
      setCompletedJobChoiceUid(job.uid);
      showMsg('Geld gesichert! Wähle jetzt Sofort-Kasse oder +25% Bar-Bonus.', 'good');
      return;
    }

    if (mode === 'stealth') {
      const hasSc = hasSpecialist(player, 'safecracker');
      const failChance = Math.max(0.08, (0.34 - (hasSc ? 0.14 : 0)) * diffRisk);
      if (Math.random() < failChance) {
        sidAudio.siren();
        onUpdatePlayer(
          (p) => ({ ...p, wanted: Math.min(100, p.wanted + 12), hp: Math.max(15, p.hp - 10) }),
          `ALARM bei „${job.title}“! ${player.name} entkommt knapp mit der Akte (+12% Fahndung).`,
          'warn'
        );
        setCompletedJobChoiceUid(job.uid);
        showMsg('Knapp entkommen (-10 HP, +12% Fahndung), aber Akte gesichert!', 'info');
        return;
      }
      sidAudio.fanfare();
      setCompletedJobChoiceUid(job.uid);
      showMsg('Lautlos beschafft! Wähle jetzt Sofort-Kasse oder +25% Bar-Bonus.', 'good');
      return;
    }

    // Standard-Abschluss inkl. optionalem Risiko-Check
    let riskMsg = '';
    if (job.riskCheck === 'police_control' && player.wanted >= 28) {
      const controlChance = Math.min(0.65, ((player.wanted - 20) / 100) * diffRisk);
      if (Math.random() < controlChance) {
        const fine = Math.min(player.cash, 90);
        onUpdatePlayer(
          (p) => ({ ...p, cash: Math.max(0, p.cash - fine), wanted: Math.min(100, p.wanted + 5) }),
          `Polizei-Kontrolle bei „${job.title}“: $${fine} Schmiergeld gezahlt.`,
          'warn'
        );
        riskMsg = ` (Kontrolle unterwegs: -$${fine})`;
      }
    } else if (job.riskCheck === 'ambush') {
      const ambushChance = 0.42 * diffRisk;
      if (Math.random() < ambushChance && getCombatPower(player) < 30) {
        const dmg = Math.round(12 * diffRisk);
        onUpdatePlayer(
          (p) => ({ ...p, hp: Math.max(15, p.hp - dmg) }),
          `Hinterhalt bei „${job.title}“! ${player.name} schlägt sich durch (-${dmg} HP).`,
          'warn'
        );
        riskMsg = ` (Rivalen-Hinterhalt: -${dmg} HP)`;
      }
    }

    sidAudio.fanfare();
    setCompletedJobChoiceUid(job.uid);
    showMsg(`Auftrag erfüllt!${riskMsg} Sofort kassieren oder in die Bar melden (+25%)?`, 'good');
  };

  const finalizeBarJob = (job: ActiveBarJob, returnToBar: boolean) => {
    setCompletedJobChoiceUid(null);
    if (returnToBar) {
      sidAudio.keyClick();
      onUpdatePlayer(
        (p) => {
          const nextWanted = Math.max(
            0,
            Math.min(100, p.wanted + job.wantedGain - (job.wantedReduce ?? 0))
          );
          return {
            ...p,
            wanted: nextWanted,
            carCondition:
              job.bonusCarRepair && p.carId
                ? Math.min(100, p.carCondition + job.bonusCarRepair)
                : p.carCondition,
            loanRoundsLeft:
              job.bonusLoanGrace && p.loanAmount > 0
                ? p.loanRoundsLeft + job.bonusLoanGrace
                : p.loanRoundsLeft,
            activeBarJobs: (p.activeBarJobs ?? []).map((j) =>
              j.uid === job.uid ? { ...j, status: 'return_to_bar' as const } : j
            ),
          };
        },
        `BAR-AUFTRAG „${job.title}“ erledigt! Melde dich in ${LOCATIONS[job.pickupBar].shortName} für +25% Bonus.`,
        'good'
      );
      showMsg(
        `Zurück zu ${LOCATIONS[job.pickupBar].name} für +25% Trinkgeld! (Grüner ✓-Marker auf Karte)`,
        'good'
      );
      return;
    }

    sidAudio.cash();
    onUpdatePlayer(
      (p) => {
        const nextWanted = Math.max(
          0,
          Math.min(100, p.wanted + job.wantedGain - (job.wantedReduce ?? 0))
        );
        const updated: Player = {
          ...p,
          cash: p.cash + job.rewardCash,
          points: p.points + job.rewardPoints,
          wanted: nextWanted,
          crimesCommitted: p.crimesCommitted + 1,
          barTrust: (p.barTrust ?? 0) + 1,
          barJobsCompleted: (p.barJobsCompleted ?? 0) + 1,
          carCondition:
            job.bonusCarRepair && p.carId
              ? Math.min(100, p.carCondition + job.bonusCarRepair)
              : p.carCondition,
          loanRoundsLeft:
            job.bonusLoanGrace && p.loanAmount > 0
              ? p.loanRoundsLeft + job.bonusLoanGrace
              : p.loanRoundsLeft,
          activeBarJobs: (p.activeBarJobs ?? []).filter((j) => j.uid !== job.uid),
        };
        const r1 = advanceContracts(updated, { type: 'earn_cash', amount: job.rewardCash });
        const r2 = advanceContracts(r1.player, { type: 'commit_crimes', count: 1 });
        if (r1.completed.length + r2.completed.length > 0) sidAudio.contractDone();
        return r2.player;
      },
      `BAR-AUFTRAG ERLEDIGT: ${player.name} kassiert ${formatMoney(job.rewardCash)} & +${job.rewardPoints} Pkt. für „${job.title}“ (+1 Wirt-Vertrauen).`,
      'good'
    );
    showMsg(
      `+${formatMoney(job.rewardCash)} & +${job.rewardPoints} Pkt. kassiert! (+1 Wirt-Vertrauen)`,
      'good'
    );
  };
  const rank = getRank(player.points);
  const car = getCar(player.carId);
  const weapon = getWeapon(player.weaponId);
  const maxCargo = getMaxCargo(player);
  const usedCargo = getTotalGoods(player);
  const territory = state.territories[locationId];
  const owner = territory ? state.players.find((p) => p.id === territory.ownerId) : null;
  const parsedAmount = Math.max(50, Math.floor(Number(amountInput) || 0));

  const buyableGoods = GOOD_IDS.filter((id) => GOODS[id].buyAt.includes(locationId));
  const sellableGoods = GOOD_IDS.filter((id) => GOODS[id].sellAt.includes(locationId));

  const hasLawyer = hasSpecialist(player, 'lawyer');
  const hasAccountant = hasSpecialist(player, 'accountant');
  const bribeMult = (hasLawyer ? 0.7 : 1) * (state.worldEffect?.bribeDiscount ? 0.75 : 1);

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

  const getBuyPrice = (id: GoodId) => {
    const q = state.market.goods[id];
    if (id === 'whisky' && locationId === 'station') return Math.round(q.buy * 1.12);
    return q.buy;
  };

  const hasProhibitionChain = getActiveSupplyChains(state.territories, player.id).some(
    (c) => c.id === 'prohibition'
  );

  const getSellPrice = (id: GoodId) => {
    const q = state.market.goods[id];
    let price = q.sell;
    if (id === 'whisky' && locationId === 'casino') price = Math.round(price * 1.15);
    if (id === 'whisky' && hasProhibitionChain) price = Math.round(price * 1.2);
    if (id === 'cigars' && locationId === 'casino') price = Math.round(price * 1.1);
    if (id === 'silk' && locationId === 'jeweler') price = Math.round(price * 1.12);
    if (id === 'morphine' && locationId === 'forger') price = Math.round(price * 1.12);
    return price;
  };

  const handleBuyGood = (id: GoodId, qty: number) => {
    const def = GOODS[id];
    const unitPrice = getBuyPrice(id);
    const space = maxCargo - usedCargo;
    if (space <= 0) {
      sidAudio.error();
      showMsg(`Laderaum voll (${usedCargo}/${maxCargo})! Kaufe ein besseres Auto oder den Geheimkeller.`, 'bad');
      return;
    }
    const actual = Math.min(qty, space, Math.floor(player.cash / unitPrice));
    if (actual <= 0) {
      sidAudio.error();
      showMsg(`Zu wenig Bargeld für 1 ${def.unit} (${formatMoney(unitPrice)}).`, 'bad');
      return;
    }
    sidAudio.cash();
    const cost = actual * unitPrice;
    const extraWanted = id === 'morphine' ? actual * 2 : 0;
    onUpdatePlayer(
      (p) => {
        const nextGoods = { ...p.goods, [id]: (p.goods[id] ?? 0) + actual };
        return {
          ...p,
          cash: p.cash - cost,
          goods: nextGoods,
          booze: nextGoods.whisky,
          wanted: Math.min(100, p.wanted + extraWanted),
          campaignStats: {
            ...p.campaignStats,
            goodsTraded: (p.campaignStats?.goodsTraded ?? 0) + actual,
          },
        };
      },
      `${player.name} lädt ${actual} ${def.shortName} für ${formatMoney(cost)}.`,
      id === 'morphine' ? 'warn' : 'info'
    );
    showMsg(`${actual}× ${def.shortName} gekauft (${formatMoney(cost)}).`, 'good');
  };

  const handleSellGood = (id: GoodId) => {
    const def = GOODS[id];
    const qty = player.goods?.[id] ?? 0;
    if (qty <= 0) {
      sidAudio.error();
      showMsg(`Du hast kein ${def.shortName} geladen.`, 'bad');
      return;
    }
    const unitPrice = getSellPrice(id);
    const rev = qty * unitPrice;
    const pts = qty * def.pointsPerUnit;
    const wantedGain = Math.min(18, qty * def.wantedPerUnit);
    sidAudio.cash();
    onUpdatePlayer(
      (p) => {
        const nextGoods = { ...p.goods, [id]: 0 };
        let np: Player = {
          ...p,
          cash: p.cash + rev,
          goods: nextGoods,
          booze: nextGoods.whisky,
          points: p.points + pts,
          wanted: Math.min(100, p.wanted + wantedGain),
          crimesCommitted: p.crimesCommitted + 1,
          campaignStats: {
            ...p.campaignStats,
            goodsTraded: (p.campaignStats?.goodsTraded ?? 0) + qty,
          },
        };
        const r1 = advanceContracts(np, { type: 'sell_goods', good: id, qty });
        const r2 = advanceContracts(r1.player, { type: 'earn_cash', amount: rev });
        const r3 = advanceContracts(r2.player, { type: 'commit_crimes', count: 1 });
        if (r1.completed.length + r2.completed.length + r3.completed.length > 0) {
          sidAudio.contractDone();
        }
        return r3.player;
      },
      `${player.name} verkauft ${qty}× ${def.shortName} für ${formatMoney(rev)} (+${pts} Pkt.).`,
      'good'
    );
    showMsg(`${qty}× ${def.shortName} verkauft! +${formatMoney(rev)} (+${pts} Pkt.).`, 'good');
  };

  const handleExtort = () => {
    if (!loc.extortable) return;
    if (territory && territory.ownerId === player.id) {
      showMsg('Dieses Gebiet zahlt bereits an dich!', 'info');
      return;
    }
    if (rank.level < 1) {
      sidAudio.error();
      showMsg('Der Besitzer lacht dich aus! Mindestens Rang „Kleinganove“ (100 Pkt.) nötig.', 'bad');
      return;
    }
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
    const chance = Math.min(0.92, Math.max(0.24, 0.45 + (power - needed) * 0.02));
    if (Math.random() < chance) {
      const income = loc.baseProtectionIncome ?? 350;
      const downPayment = Math.round(income * 0.5);
      sidAudio.cash();
      onUpdatePlayer(
        (p) => {
          const base: Player = {
            ...p,
            cash: p.cash + downPayment,
            points: p.points + 140,
            wanted: Math.min(100, p.wanted + 12),
            crimesCommitted: p.crimesCommitted + 1,
          };
          const r1 = advanceContracts(base, { type: 'extort_territory' });
          const r2 = advanceContracts(r1.player, { type: 'commit_crimes' });
          if (r1.completed.length + r2.completed.length > 0) sidAudio.contractDone();
          return r2.player;
        },
        `${player.name} erpresst ${loc.shortName}! +${formatMoney(income)}/Monat Schutzgeld.`,
        'good',
        (s) => ({
          ...s,
          territories: {
            ...s.territories,
            [locationId]: { ownerId: player.id, type: 'protection', income },
          },
        })
      );
      showMsg(`Erfolg! ${loc.shortName} zahlt nun ${formatMoney(income)}/Monat (+${formatMoney(downPayment)} sofort).`, 'good');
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
      `${player.name} kauft ${loc.name} für ${formatMoney(loc.buyPrice)}!`,
      'good',
      (s) => ({
        ...s,
        territories: {
          ...s.territories,
          [locationId]: { ownerId: player.id, type: 'owned', income: loc.propertyIncome! },
        },
      })
    );
    showMsg(`Gekauft! ${loc.name} bringt nun ${formatMoney(loc.propertyIncome)}/Monat.`, 'good');
  };

  const handlePickpocket = (placeLabel: string) => {
    if (state.actionsTakenThisTurn >= 3) {
      sidAudio.error();
      showMsg('Du warst diesen Monat schon genug aktiv. Beende deine Runde oder ziehe weiter.', 'bad');
      return;
    }
    const successChance = Math.min(
      0.86,
      0.64 + rank.level * 0.03 - (state.difficulty === 'hard' ? 0.08 : 0)
    );
    if (Math.random() < successChance) {
      const loot = randInt(60, 175 + rank.level * 24);
      const pts = randInt(34, 62);
      sidAudio.cash();
      onUpdatePlayer(
        (p) => {
          const base: Player = {
            ...p,
            cash: p.cash + loot,
            points: p.points + pts,
            wanted: Math.min(100, p.wanted + 4),
            crimesCommitted: p.crimesCommitted + 1,
          };
          const r1 = advanceContracts(base, { type: 'commit_crimes' });
          const r2 = advanceContracts(r1.player, { type: 'earn_cash', amount: loot });
          if (r1.completed.length + r2.completed.length > 0) sidAudio.contractDone();
          return r2.player;
        },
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

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/80 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={loc.name}
    >
      <div className="w-full max-w-2xl max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[90dvh] flex flex-col bg-[#0E0E1A] border-2 border-[#706DEB] text-zinc-100">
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

        {/* VIC-II Szene */}
        <div className="w-full border-b-2 border-[#2E2C9B] bg-black relative">
          <canvas
            ref={canvasRef}
            width={160}
            height={56}
            className="w-full h-24 sm:h-32 object-cover block pixelated"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 bg-black/90 border-t border-[#4A4A4A] text-xs font-term">
            <span>
              Bar: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong>
              {player.fakeCash > 0 && (
                <span className="text-[#C46C71] ml-2">
                  Blüten: {formatMoney(player.fakeCash)}
                </span>
              )}
            </span>
            <span>
              Fracht: <strong className="text-[#EDF171]">{usedCargo}/{maxCargo}</strong>
              {' · '}Kampf: <strong className="text-[#75CEC8]">{getCombatPower(player)}</strong>
            </span>
            {owner && territory && (
              <span style={{ color: owner.color }}>
                {territory.type === 'owned' ? 'Besitzer' : 'Schutzgeld'}: {owner.name}
              </span>
            )}
          </div>
        </div>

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
        {(matchingBarJobs.length > 0 || (isBarHub && readyReturnBarJobs.length > 0)) && (
          <div className="px-4 pt-3 flex flex-col gap-2">
            {isBarHub && readyReturnBarJobs.length > 0 && (
              <div className="bg-[#0D2310] border-2 border-[#A9FF9F] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="font-term text-xs text-[#A9FF9F]">
                  <strong>✓ {readyReturnBarJobs.length} Bar-Auftrag/-Aufträge abgabebereit!</strong>{' '}
                  Hol dir dein +25% Wirt-Trinkgeld am Auftragsbrett.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    onOpenBarBoard(locationId as 'pub_angel' | 'harbor_bar');
                  }}
                  className="min-h-[40px] px-3 py-1.5 bg-[#A9FF9F] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                >
                  ZUM BRETT
                </button>
              </div>
            )}

            {matchingBarJobs.map((job) => {
              const cat = BAR_JOB_CATEGORIES[job.category];
              const stage = job.stages[job.stageIndex];
              const isFinal = job.stageIndex >= job.stages.length - 1;
              const waitingPayout = completedJobChoiceUid === job.uid;
              const barBonusCash =
                Math.round((job.rewardCash * BAR_RETURN_BONUS_MULT) / 10) * 10;

              return (
                <div
                  key={job.uid}
                  className="bg-[#1D1C08] border-2 border-[#EDF171] p-3 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-term text-[10px] px-1.5 py-0.5 border font-bold"
                        style={{
                          color: cat.color,
                          borderColor: cat.color,
                          backgroundColor: cat.bg,
                        }}
                      >
                        ★ {cat.label}
                      </span>
                      <span className="font-c64 text-[11px] text-[#EDF171]">{job.title}</span>
                    </div>
                    <span className="font-term text-[11px] text-[#75CEC8] tabular-nums">
                      Etappe {job.stageIndex + 1}/{job.stages.length} · {job.turnsLeft} Rd.
                    </span>
                  </div>
                  <div className="font-term text-xs text-white">{stage.actionLabel}</div>

                  {!isFinal ? (
                    <button
                      type="button"
                      onClick={() => applyJobStageAdvance(job)}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                    >
                      ÜBERNEHMEN → WEITER ZU{' '}
                      {LOCATIONS[job.stages[job.stageIndex + 1].locationId].shortName.toUpperCase()}
                    </button>
                  ) : waitingPayout ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => finalizeBarJob(job, false)}
                        className="min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                      >
                        SOFORT: {formatMoney(job.rewardCash)} (+1 Vertr.)
                      </button>
                      <button
                        type="button"
                        onClick={() => finalizeBarJob(job, true)}
                        className="min-h-[44px] px-3 py-2 bg-[#0D2310] hover:bg-[#56AC4D] text-[#A9FF9F] hover:text-black font-c64 text-[10px] border border-[#A9FF9F] cursor-pointer"
                      >
                        IN BAR (+25%): {formatMoney(barBonusCash)} (+2 Vertr.)
                      </button>
                    </div>
                  ) : job.choiceKind === 'debt' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => resolveFinalStageAttempt(job, 'talk')}
                        className="min-h-[44px] px-2.5 py-2 bg-[#2E2C9B] hover:bg-[#706DEB] text-white font-term text-xs font-semibold border border-[#75CEC8] cursor-pointer"
                      >
                        Überreden (0% Fahnd.)
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveFinalStageAttempt(job, 'threat')}
                        className="min-h-[44px] px-2.5 py-2 bg-[#3A2C0A] hover:bg-[#EDF171] text-[#EDF171] hover:text-black font-term text-xs font-semibold border border-[#EDF171] cursor-pointer"
                      >
                        Drohen (+4% Fahnd.)
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveFinalStageAttempt(job, 'force')}
                        className="min-h-[44px] px-2.5 py-2 bg-[#813338] hover:bg-[#C46C71] text-white hover:text-black font-term text-xs font-semibold border border-[#C46C71] cursor-pointer"
                      >
                        Durchgreifen (sicher)
                      </button>
                    </div>
                  ) : job.choiceKind === 'witness' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => resolveFinalStageAttempt(job, 'threat')}
                        className="min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-term text-xs font-semibold border border-white cursor-pointer"
                      >
                        Einschüchtern (+4% Fahnd.)
                      </button>
                      <button
                        type="button"
                        disabled={player.cash < 120}
                        onClick={() => resolveFinalStageAttempt(job, 'bribe')}
                        className={`min-h-[44px] px-3 py-2 font-term text-xs font-semibold border ${
                          player.cash >= 120
                            ? 'bg-[#2E2C9B] hover:bg-[#706DEB] text-white border-[#75CEC8] cursor-pointer'
                            : 'bg-black text-[#666] border-[#444] cursor-not-allowed'
                        }`}
                      >
                        Schweigegeld ($120 · sicher)
                      </button>
                    </div>
                  ) : job.choiceKind === 'police_file' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => resolveFinalStageAttempt(job, 'stealth')}
                        className="min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-term text-xs font-semibold border border-white cursor-pointer"
                      >
                        Schleichen (Safeknacker-Bonus)
                      </button>
                      <button
                        type="button"
                        disabled={player.cash < 150}
                        onClick={() => resolveFinalStageAttempt(job, 'bribe')}
                        className={`min-h-[44px] px-3 py-2 font-term text-xs font-semibold border ${
                          player.cash >= 150
                            ? 'bg-[#2E2C9B] hover:bg-[#706DEB] text-white border-[#75CEC8] cursor-pointer'
                            : 'bg-black text-[#666] border-[#444] cursor-not-allowed'
                        }`}
                      >
                        Beamten bestechen ($150 · sicher)
                      </button>
                    </div>
                  ) : job.triggersShaftHeist ? (
                    <button
                      type="button"
                      onClick={() => {
                        sidAudio.keyClick();
                        onStartShaftHeist({
                          source: 'bar_job',
                          barJobUid: job.uid,
                          pickupBar: job.pickupBar,
                          title: loc.shortName,
                          baseLoot: job.rewardCash,
                          rewardPoints: job.rewardPoints,
                          wantedGain: job.wantedGain,
                          difficulty: job.difficulty,
                        });
                      }}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                    >
                      🪢 ABSEILEN &amp; SCHACHTRAUB STARTEN ({formatMoney(job.rewardCash)}+)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => resolveFinalStageAttempt(job, 'default')}
                      className="w-full min-h-[44px] px-3 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white cursor-pointer"
                    >
                      AUFTRAG ERFÜLLEN ({formatMoney(job.rewardCash)} / +{job.rewardPoints} Pkt.)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3 font-term text-sm">
          {/* === SCHWARZMARKT-KAUF (falls Ort Waren anbietet) === */}
          {buyableGoods.length > 0 && (
            <div className="bg-black border border-[#4A4A4A] p-3 flex flex-col gap-2">
              <div className="text-xs font-bold text-[#75CEC8]">
                SCHWARZMARKT-EINKAUF (Laderaum {usedCargo}/{maxCargo})
              </div>
              {buyableGoods.map((id) => {
                const def = GOODS[id];
                const price = getBuyPrice(id);
                const tr = trendLabel(state.market.goods[id].trend);
                const owned = player.goods?.[id] ?? 0;
                return (
                  <div
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[#252535] pt-2 text-xs"
                  >
                    <div>
                      <strong className="text-white">{def.name}</strong>{' '}
                      <span className="text-[#A9FF9F] font-bold">{formatMoney(price)}</span>{' '}
                      <span className={tr.cls}>{tr.text}</span>
                      <div className="text-[11px] text-[#B2B2B2]">
                        Risiko: {def.riskLabel} · Bestand: {owned} · Verkauf ~{formatMoney(state.market.goods[id].sell)}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleBuyGood(id, 1)}
                        className="min-h-[38px] px-2.5 bg-[#2E2C9B] hover:bg-[#706DEB] text-white border border-[#706DEB] font-bold cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBuyGood(id, 3)}
                        className="min-h-[38px] px-2.5 bg-[#2E2C9B] hover:bg-[#706DEB] text-white border border-[#706DEB] font-bold cursor-pointer"
                      >
                        +3
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBuyGood(id, maxCargo)}
                        className="min-h-[38px] px-2.5 bg-[#EDF171] hover:bg-white text-black border border-white font-bold cursor-pointer"
                      >
                        VOLL
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* === SCHWARZMARKT-VERKAUF (falls Ort Waren ankauft) === */}
          {sellableGoods.length > 0 && (
            <div className="bg-black border border-[#4A4A4A] p-3 flex flex-col gap-2">
              <div className="text-xs font-bold text-[#EDF171]">SCHWARZMARKT-ANKAUF</div>
              {sellableGoods.map((id) => {
                const def = GOODS[id];
                const price = getSellPrice(id);
                const tr = trendLabel(state.market.goods[id].trend);
                const owned = player.goods?.[id] ?? 0;
                return (
                  <div
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[#252535] pt-2 text-xs"
                  >
                    <div>
                      <strong className="text-white">{def.name}</strong>{' '}
                      <span className="text-[#EDF171] font-bold">{formatMoney(price)}/{def.unit}</span>{' '}
                      <span className={tr.cls}>{tr.text}</span>
                      <div className="text-[11px] text-[#B2B2B2]">
                        An Bord: {owned} {def.unit}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={owned <= 0}
                      onClick={() => handleSellGood(id)}
                      className={`min-h-[38px] px-3 font-bold border ${
                        owned > 0
                          ? 'bg-[#56AC4D] hover:bg-[#A9FF9F] text-black border-white cursor-pointer'
                          : 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                      }`}
                    >
                      {owned > 0 ? `Verkaufen (${formatMoney(owned * price)})` : 'Keine Ware'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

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
              </div>
              <div className="border-t border-[#2E2C9B] pt-3 flex flex-col gap-2">
                <ActionBtn
                  label="BANKÜBERFALL PLANEN! (Tresor-Minispiel / Frontal · ab Rang Einbrecher)"
                  tone="danger"
                  onClick={() => {
                    if (rank.level < 3) {
                      sidAudio.error();
                      showMsg('Mindestens Rang „Einbrecher“ (500 Pkt.) nötig!', 'bad');
                      return;
                    }
                    sidAudio.keyClick();
                    onStartHeistPlan({
                      target: 'bank',
                      title: 'First National Bank — Haupttresor',
                      subtitle: '3-stufiges Zahlenschloss oder offenes Gefecht',
                      baseLootMin: 3000,
                      baseLootMax: 6500,
                      bribeCost: 750,
                      enemyHp: state.difficulty === 'hard' ? 145 : 115,
                      enemyPower: state.difficulty === 'hard' ? 38 : 28,
                      rewardPoints: 540,
                      wantedGain: 30,
                    });
                  }}
                />
                <ActionBtn
                  label="🪢 SCHACHTRAUB! (8-Bit Abseil-Minispiel · ab Rang Taschendieb)"
                  tone="primary"
                  onClick={() => {
                    if (rank.level < 2) {
                      sidAudio.error();
                      showMsg('Mindestens Rang „Taschendieb“ (250 Pkt.) nötig!', 'bad');
                      return;
                    }
                    sidAudio.keyClick();
                    onStartShaftHeist({
                      source: 'bank',
                      title: 'Chicago Bank',
                      baseLoot: randInt(1900, 3200),
                      rewardPoints: 360,
                      wantedGain: 22,
                      fallbackEnemy: {
                        name: 'Bank-Sicherheitsdienst',
                        type: 'guard',
                        hp: state.difficulty === 'hard' ? 115 : 90,
                        maxHp: state.difficulty === 'hard' ? 115 : 90,
                        power: state.difficulty === 'hard' ? 32 : 24,
                        count: 2,
                        rewardCash: 950,
                        rewardPoints: 180,
                        wantedGain: 20,
                      },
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
                  <div className="text-xs text-[#B2B2B2]">
                    Deine Schulden ({Math.round(LOAN_INTEREST_RATE * 100)}%/Mon.)
                  </div>
                  <div className="text-base font-bold text-[#C46C71]">
                    {formatMoney(player.loanAmount)}
                  </div>
                  {player.loanAmount > 0 && (
                    <div className="text-xs text-[#EDF171] mt-0.5">
                      Frist: noch {player.loanRoundsLeft} Runden!
                    </div>
                  )}
                </div>
                <div className="bg-black border border-[#4A4A4A] p-3">
                  <div className="text-xs text-[#B2B2B2]">
                    Deine Anlage ({Math.round(INVESTMENT_INTEREST_RATE * 100)}%/Mon.)
                  </div>
                  <div className="text-base font-bold text-[#A9FF9F]">
                    {formatMoney(player.loanInvestment)}
                  </div>
                  <div className="text-xs text-[#75CEC8] mt-0.5">
                    +{formatMoney(Math.round(player.loanInvestment * INVESTMENT_INTEREST_RATE))}/Mon.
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
                  label={`Kredit (${LOAN_DEADLINE_ROUNDS} Rnd.)`}
                  tone="warn"
                  onClick={() => {
                    const maxLoan = 1200 + rank.level * 1200;
                    if (player.loanAmount + parsedAmount > maxLoan) {
                      sidAudio.error();
                      showMsg(`Maximal ${formatMoney(maxLoan)} Kredit auf deinem Rang!`, 'bad');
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
                      `${player.name} leiht sich ${formatMoney(parsedAmount)} bei Tony.`,
                      'warn'
                    );
                    showMsg(`${formatMoney(parsedAmount)} erhalten. Frist: ${LOAN_DEADLINE_ROUNDS} Runden!`, 'info');
                  }}
                />
                <ActionBtn
                  label="Tilgen"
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
                      `${player.name} tilgt ${formatMoney(pay)} Schulden.`,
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
                      `${player.name} investiert ${formatMoney(amt)} bei Tony.`,
                      'good'
                    );
                    showMsg(`${formatMoney(amt)} angelegt!`, 'good');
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
                      `${player.name} zieht ${formatMoney(amt)} ab.`,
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
                Waffe: <strong className="text-white">{weapon.name}</strong> · Weste:{' '}
                <strong className="text-white">{player.armorVest ? 'JA' : 'NEIN'}</strong> · Dynamit:{' '}
                <strong className="text-white">{player.dynamite}</strong>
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
                        {w.name} <span className="text-xs text-[#EDF171]">(ATK +{w.power})</span>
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
                          `${player.name} kauft ${w.name}.`,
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
                  label={player.armorVest ? 'Weste: AKTIV' : 'Schutzweste ($750)'}
                  disabled={player.armorVest || player.cash < 750}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 750, armorVest: true }),
                      `${player.name} kauft eine Schutzweste.`,
                      'good'
                    );
                    showMsg('Schutzweste angelegt (+14 ATK).', 'good');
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
                      `${player.name} kauft Dynamit.`,
                      'warn'
                    );
                    showMsg('Dynamit gekauft!', 'good');
                  }}
                />
                <ActionBtn
                  label="Banden-Waffe ($380)"
                  disabled={player.cash < 380 || player.gangWeapons >= player.gangCount}
                  onClick={() => {
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - 380, gangWeapons: p.gangWeapons + 1 }),
                      `${player.name} bewaffnet ein Bandenmitglied.`,
                      'good'
                    );
                    showMsg(`Banden-Waffen: ${player.gangWeapons + 1}/${player.gangCount}.`, 'good');
                  }}
                />
              </div>
            </div>
          )}

          {/* === AUTOHÄNDLER === */}
          {locationId === 'garage' && (
            <div className="flex flex-col gap-2">
              <div className="text-xs text-[#75CEC8]">
                Wagen:{' '}
                <strong className="text-white">
                  {car ? `${car.name} (${player.carCondition}%)` : 'Zu Fuß (4 Felder)'}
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
                          ({c.moves} BP · +{c.cargo} Fracht)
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
                        showMsg(`${c.name} gekauft!`, 'good');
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
                  label={`Reparieren (${car ? formatMoney(Math.max(100, (100 - player.carCondition) * 8)) : '-'})`}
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
                      `${player.name} repariert seinen Wagen.`,
                      'info'
                    );
                    showMsg('Wagen wieder bei 100%!', 'good');
                  }}
                />
                <ActionBtn
                  label="Auto klauen (Kurzschließen-Minispiel!)"
                  tone="danger"
                  onClick={() => {
                    sidAudio.keyClick();
                    onStartHeistPlan({
                      target: 'car_theft',
                      title: "Mike's Autohaus — Autodiebstahl",
                      subtitle: 'Zündkabel-Sequenz merken & mit Beute fliehen',
                      baseLootMin: 0,
                      baseLootMax: 0,
                      bribeCost: 180,
                      enemyHp: 50,
                      enemyPower: 14,
                      rewardPoints: 120,
                      wantedGain: 16,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {/* === KNEIPE BLAUER ENGEL (Bande + SPEZIALISTEN!) === */}
          {locationId === 'pub_angel' && (
            <>
              <div className="bg-[#1D1C08] border-2 border-[#EDF171] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="font-c64 text-[10px] text-[#EDF171]">
                    ★ HINTERZIMMER-AUFTRAGSBRETT
                  </div>
                  <div className="text-[#CCCCCC] mt-0.5">
                    {state.barJobBoard?.length ?? 0} Monats-Aufträge frei · Vertrauensstufe:{' '}
                    <strong style={{ color: getBarTrustTier(player.barTrust ?? 0).color }}>
                      {getBarTrustTier(player.barTrust ?? 0).label}
                    </strong>
                    {readyReturnBarJobs.length > 0 && (
                      <span className="text-[#A9FF9F]">
                        {' '}
                        · {readyReturnBarJobs.length} abgabebereit (+25%)
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    onOpenBarBoard('pub_angel');
                  }}
                  className="min-h-[44px] px-3.5 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white shrink-0 cursor-pointer"
                >
                  AUFTRÄGE ({state.barJobBoard?.length ?? 0})
                </button>
              </div>

              <div className="text-xs text-[#75CEC8] font-semibold">
                SPEZIALISTEN ANHEUERN (Einzigartige Crew-Boni)
              </div>
              <div className="flex flex-col gap-1.5">
                {SPECIALISTS.map((sp) => {
                  const hired = hasSpecialist(player, sp.id);
                  const locked = rank.level < sp.minRank;
                  return (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 bg-[#121226] border border-[#706DEB] p-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#EDF171]">
                          {sp.name} „{sp.nickname}“
                        </div>
                        <div className="text-[11px] text-[#D4D4D8]">{sp.effectText}</div>
                        <div className="text-[10px] text-[#75CEC8]">
                          Gage: {formatMoney(sp.monthlyWage)}/Mon.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={hired || locked || player.cash < sp.hireCost}
                        onClick={() => {
                          sidAudio.fanfare();
                          onUpdatePlayer(
                            (p) => ({
                              ...p,
                              cash: p.cash - sp.hireCost,
                              specialists: [...p.specialists, sp.id],
                              movesLeft: sp.id === 'driver' ? p.movesLeft + 2 : p.movesLeft,
                              points: p.points + 120,
                            }),
                            `${player.name} heuert Spezialist „${sp.nickname}“ (${sp.name}) an!`,
                            'good'
                          );
                          showMsg(`${sp.name} „${sp.nickname}“ ist jetzt in deiner Crew!`, 'good');
                        }}
                        className={`min-h-[38px] px-2.5 font-bold border shrink-0 whitespace-nowrap ${
                          hired
                            ? 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                            : locked || player.cash < sp.hireCost
                            ? 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                            : 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
                        }`}
                      >
                        {hired ? 'IN CREW' : locked ? `RANG ${sp.minRank}` : formatMoney(sp.hireCost)}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="text-xs text-[#75CEC8] font-semibold mt-1">
                BANDE ({player.gangCount}/12 Mann · Gage {formatMoney(player.gangWages)}/Mon.)
              </div>
              <div className="flex flex-col gap-1.5">
                {GANG_ROLES.map((g) => {
                  const locked = rank.level < g.minRank;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 bg-black border border-[#4A4A4A] p-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white">
                          {g.name} <span className="text-[#A9FF9F]">(+{g.power} ATK)</span>
                        </div>
                        <div className="text-[11px] text-[#B2B2B2]">
                          {g.desc} · {formatMoney(g.monthlyWage)}/Mon.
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
                          showMsg(`${g.name} angeheuert!`, 'good');
                        }}
                        className={`min-h-[38px] px-2.5 font-bold border shrink-0 whitespace-nowrap ${
                          locked || player.cash < g.hireCost || player.gangCount >= 12
                            ? 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                            : 'bg-[#2E2C9B] text-white border-[#706DEB] hover:bg-[#706DEB] cursor-pointer'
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
                  label={
                    state.pubJobDoneThisTurn
                      ? 'Gelegenheitsjob (1×/Zug ✓)'
                      : 'Gelegenheitsjob (Aufgabe · 1×/Zug)'
                  }
                  tone="primary"
                  disabled={state.pubJobDoneThisTurn}
                  onClick={() => {
                    sidAudio.keyClick();
                    onStartPubJob();
                  }}
                />
                <ActionBtn label="Schutzgeld fordern" tone="warn" onClick={handleExtort} />
                <ActionBtn
                  label={`Kneipe kaufen (${formatMoney(loc.buyPrice ?? 8500)})`}
                  tone="muted"
                  onClick={handleBuyProperty}
                />
              </div>
            </>
          )}

          {/* === HAFEN-DESTILLE: SCHMUGGEL-BOOT === */}
          {locationId === 'harbor_bar' && (
            <div className="flex flex-col gap-2">
              <div className="bg-[#1D1C08] border-2 border-[#EDF171] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="font-c64 text-[10px] text-[#EDF171]">
                    ★ HAFENBAR-AUFTRAGSBRETT
                  </div>
                  <div className="text-[#CCCCCC] mt-0.5">
                    {state.barJobBoard?.length ?? 0} Stadt-Aufträge abholbar ·{' '}
                    {readyReturnBarJobs.length > 0 ? (
                      <span className="text-[#A9FF9F]">
                        {readyReturnBarJobs.length} abgabebereit (+25% Bonus)
                      </span>
                    ) : (
                      <span>Vertrauen: {getBarTrustTier(player.barTrust ?? 0).label}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    onOpenBarBoard('harbor_bar');
                  }}
                  className="min-h-[44px] px-3.5 py-2 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border border-white shrink-0 cursor-pointer"
                >
                  AUFTRÄGE ({state.barJobBoard?.length ?? 0})
                </button>
              </div>
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs text-[#75CEC8]">
                <strong className="text-[#EDF171]">LAKE MICHIGAN NACHTFAHRT:</strong> Schleich mit dem
                Motorboot an Suchscheinwerfern der Küstenwache vorbei und hole Whisky &amp; Zigarren
                direkt aus Kanada! (Auch mit Auto-Wertung spielbar)
              </div>
              <ActionBtn
                label="SCHMUGGEL-BOOT STARTEN (Gebühr: $220 · Minispiel)"
                tone="primary"
                disabled={player.cash < 220}
                onClick={() => {
                  sidAudio.keyClick();
                  onStartBoat(220);
                }}
              />
            </div>
          )}

          {/* === BAHNHOF (UNION STATION) === */}
          {locationId === 'station' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ActionBtn
                label="Taschendiebstahl (Start-Cash)"
                tone="primary"
                onClick={() => handlePickpocket('Union Station')}
              />
              <ActionBtn
                label="POSTZUG-COUP PLANEN! (ab Rang Gangster)"
                tone="danger"
                onClick={() => {
                  if (rank.level < 5) {
                    sidAudio.error();
                    showMsg('Erst ab Rang „Gangster“ (1.500 Pkt.) möglich!', 'bad');
                    return;
                  }
                  sidAudio.keyClick();
                  onStartHeistPlan({
                    target: 'train',
                    title: 'Union Station — Postzug-Tresorwagen',
                    subtitle: 'Schwer bewacht · Tresor-Minispiel oder Frontalangriff',
                    baseLootMin: 3600,
                    baseLootMax: 7200,
                    bribeCost: 850,
                    enemyHp: 135,
                    enemyPower: 35,
                    rewardPoints: 640,
                    wantedGain: 28,
                  });
                }}
              />
            </div>
          )}

          {/* === U-BAHN === */}
          {locationId === 'subway' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="Taschendiebstahl im Gedränge"
                tone="primary"
                onClick={() => handlePickpocket('U-Bahn')}
              />
              <ActionBtn
                label="In Tunneln abtauchen ($120 · -15% Fahndung)"
                disabled={player.cash < 120 || player.wanted <= 0}
                onClick={() => {
                  sidAudio.keyClick();
                  onUpdatePlayer(
                    (p) => ({
                      ...p,
                      cash: p.cash - 120,
                      wanted: Math.max(0, p.wanted - 15),
                    }),
                    `${player.name} taucht in der U-Bahn ab (-15% Fahndung).`,
                    'info'
                  );
                  showMsg('Spur verloren (-15% Fahndung).', 'good');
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
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs text-[#B2B2B2]">
                Falschgeld-Druckerei (aktuelle Qualität:{' '}
                <strong className="text-[#EDF171]">{player.fakeCashQuality ?? 72}%</strong>) — starte
                die 8-Bit Presse für bis zu <strong className="text-[#A9FF9F]">+45% Bonus</strong>{' '}
                &amp; bessere Wasch-Chancen in den{' '}
                <strong className="text-white">Maxwell St. Läden</strong>!
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { cost: 200, fake: 600 },
                  { cost: 500, fake: 1500 },
                  { cost: 1000, fake: 3000 },
                ].map((pack) => (
                  <ActionBtn
                    key={pack.cost}
                    label={`Drucken: ${formatMoney(pack.fake)} (${formatMoney(pack.cost)})`}
                    disabled={player.cash < pack.cost}
                    tone="primary"
                    onClick={() => {
                      sidAudio.keyClick();
                      onStartPress(pack.cost, pack.fake);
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
                label="SPIELSAAL BETRETEN (Roulette, Automat, 17 & 4, POKER)"
                tone="primary"
                onClick={() => {
                  sidAudio.enterBuilding();
                  onOpenCasino();
                }}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#2E2C9B]">
                <ActionBtn label="Schutzgeld erpressen" tone="warn" onClick={handleExtort} />
                <ActionBtn
                  label={`Casino kaufen (${formatMoney(loc.buyPrice ?? 22000)})`}
                  tone="muted"
                  onClick={handleBuyProperty}
                />
              </div>
            </div>
          )}

          {/* === HOTEL PALACE (Unterschlupf-Upgrades!) === */}
          {locationId === 'hotel' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="Suite mieten & ausruhen ($180 · +35 HP · -12% Fahndung)"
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
                  showMsg('+35 HP und -12% Fahndung.', 'good');
                }}
              />

              <div className="text-xs text-[#75CEC8] font-bold pt-2 border-t border-[#2E2C9B]">
                UNTERSCHLUPF-UPGRADES (Permanent)
              </div>
              {HIDEOUT_UPGRADES.map((up) => {
                const owned = hasUpgrade(player, up.id);
                return (
                  <div
                    key={up.id}
                    className="flex items-center justify-between gap-2 bg-black border border-[#4A4A4A] p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{up.name}</div>
                      <div className="text-[11px] text-[#B2B2B2]">{up.effectText}</div>
                    </div>
                    <button
                      type="button"
                      disabled={owned || player.cash < up.cost}
                      onClick={() => {
                        sidAudio.fanfare();
                        onUpdatePlayer(
                          (p) => ({
                            ...p,
                            cash: p.cash - up.cost,
                            upgrades: [...p.upgrades, up.id],
                            points: p.points + 140,
                          }),
                          `${player.name} baut Unterschlupf aus: ${up.name}!`,
                          'good'
                        );
                        showMsg(`${up.name} installiert!`, 'good');
                      }}
                      className={`min-h-[38px] px-3 font-bold border shrink-0 whitespace-nowrap ${
                        owned
                          ? 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                          : player.cash < up.cost
                          ? 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                          : 'bg-[#75CEC8] text-black border-white hover:bg-white cursor-pointer'
                      }`}
                    >
                      {owned ? 'AUSGEBAUT' : formatMoney(up.cost)}
                    </button>
                  </div>
                );
              })}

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
                label={`Blüten waschen (${formatMoney(player.fakeCash)} · ${Math.min(
                  96,
                  Math.round((player.fakeCashQuality ?? 72) + (hasAccountant ? 14 : 0))
                )}% Chance)`}
                disabled={player.fakeCash <= 0}
                tone="primary"
                onClick={() => {
                  const batch = Math.min(player.fakeCash, 900);
                  const chance = Math.min(
                    0.96,
                    ((player.fakeCashQuality ?? 72) + (hasAccountant ? 14 : 0)) / 100
                  );
                  if (Math.random() < chance) {
                    const clean = Math.round(batch * 0.8);
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => {
                        const base: Player = {
                          ...p,
                          fakeCash: p.fakeCash - batch,
                          cash: p.cash + clean,
                          points: p.points + 85,
                          wanted: Math.min(100, p.wanted + 9),
                          crimesCommitted: p.crimesCommitted + 1,
                          campaignStats: {
                            ...p.campaignStats,
                            fakeLaundered: (p.campaignStats?.fakeLaundered ?? 0) + batch,
                          },
                        };
                        return advanceContracts(base, { type: 'earn_cash', amount: clean }).player;
                      },
                      `${player.name} wäscht ${formatMoney(batch)} Blüten zu ${formatMoney(clean)}!`,
                      'good'
                    );
                    showMsg(`+${formatMoney(clean)} echtes Geld erhalten!`, 'good');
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
              <ActionBtn label="Kasse plündern" onClick={() => handlePickpocket('Maxwell Street')} />
            </div>
          )}

          {/* === JUWELIER === */}
          {locationId === 'jeweler' && (
            <div className="flex flex-col gap-2">
              <ActionBtn
                label="EINBRUCH PLANEN! (Tresor-Minispiel · ab Rang Taschendieb)"
                tone="danger"
                onClick={() => {
                  if (rank.level < 2) {
                    sidAudio.error();
                    showMsg('Mindestens Rang „Taschendieb“ (250 Pkt.) erforderlich!', 'bad');
                    return;
                  }
                  sidAudio.keyClick();
                  onStartHeistPlan({
                    target: 'jeweler',
                    title: 'Juwelier Tiffany — Diamanten-Safe',
                    subtitle: '2-stufiges Zahlenschloss oder Überfall',
                    baseLootMin: 1250,
                    baseLootMax: 2900,
                    bribeCost: 340,
                    enemyHp: 72,
                    enemyPower: 21,
                    rewardPoints: 310,
                    wantedGain: 18,
                  });
                }}
              />
              <ActionBtn
                label="🪢 SCHACHTRAUB! (8-Bit Abseil-Minispiel · Dachluke)"
                tone="primary"
                onClick={() => {
                  sidAudio.keyClick();
                  onStartShaftHeist({
                    source: 'jeweler',
                    title: 'Juwelier Tiffany',
                    baseLoot: randInt(1150, 2100),
                    rewardPoints: 260,
                    wantedGain: 16,
                    fallbackEnemy: {
                      name: 'Tiffany-Wachleute',
                      type: 'guard',
                      hp: state.difficulty === 'hard' ? 88 : 68,
                      maxHp: state.difficulty === 'hard' ? 88 : 68,
                      power: state.difficulty === 'hard' ? 24 : 18,
                      count: 2,
                      rewardCash: 650,
                      rewardPoints: 140,
                      wantedGain: 14,
                    },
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
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs">
                <div>
                  Fahndung:{' '}
                  <strong className={player.wanted > 50 ? 'text-[#C46C71]' : 'text-[#EDF171]'}>
                    {player.wanted}%
                  </strong>
                  {bribeMult < 1 && (
                    <span className="ml-2 text-[#A9FF9F]">
                      Rabatt aktiv ({Math.round((1 - bribeMult) * 100)}% günstiger!)
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ActionBtn
                  label={`Beamten bestechen (${formatMoney(Math.round(300 * bribeMult))} · -25%)`}
                  disabled={player.cash < Math.round(300 * bribeMult) || player.wanted <= 0}
                  onClick={() => {
                    const cost = Math.round(300 * bribeMult);
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - cost, wanted: Math.max(0, p.wanted - 25) }),
                      `${player.name} schmiert einen Beamten (-25% Fahndung).`,
                      'good'
                    );
                    showMsg('„Wir haben nichts gesehen, Boss.“ (-25%)', 'good');
                  }}
                />
                <ActionBtn
                  label={`Polizeichef (${formatMoney(Math.round(950 * bribeMult))} · Akte sauber!)`}
                  tone="primary"
                  disabled={player.cash < Math.round(950 * bribeMult) || player.wanted <= 0}
                  onClick={() => {
                    const cost = Math.round(950 * bribeMult);
                    sidAudio.cash();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - cost, wanted: 0, points: p.points + 40 }),
                      `${player.name} lässt seine Akte vernichten!`,
                      'good'
                    );
                    showMsg('Alle Haftbefehle geschreddert (0%)!', 'good');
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
                      `${player.name} lässt Wunden verbinden.`,
                      'good'
                    );
                    showMsg('+30 HP wiederhergestellt.', 'good');
                  }}
                />
                <ActionBtn
                  label={`Vollheilung (${formatMoney(Math.max(180, (player.maxHp - player.hp) * 6))})`}
                  tone="primary"
                  disabled={player.hp >= player.maxHp}
                  onClick={() => {
                    const cost = Math.max(180, (player.maxHp - player.hp) * 6);
                    if (player.cash < cost) {
                      sidAudio.error();
                      showMsg('Nicht genug Bargeld!', 'bad');
                      return;
                    }
                    sidAudio.fanfare();
                    onUpdatePlayer(
                      (p) => ({ ...p, cash: p.cash - cost, hp: p.maxHp }),
                      `${player.name} wird komplett geheilt.`,
                      'good'
                    );
                    showMsg('Wieder 100/100 HP!', 'good');
                  }}
                />
              </div>
            </>
          )}

          {/* === RATHAUS === */}
          {locationId === 'cityhall' && (
            <>
              <div className="bg-black border border-[#4A4A4A] p-3 text-xs">
                <p className="text-white font-semibold">Sitz des Bürgermeisters von Chicago</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <span className={rank.level >= 9 ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{rank.level >= 9 ? 'X' : ' '}] Chef d. Unterwelt ({player.points}/8.500)
                  </span>
                  <span className={player.robbedArmoredCar ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{player.robbedArmoredCar ? 'X' : ' '}] Geldtransporter
                  </span>
                  <span className={player.eliminatedMayor ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                    [{player.eliminatedMayor ? 'X' : ' '}] Bürgermeister
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ActionBtn
                  label={
                    player.eliminatedMayor
                      ? 'BÜRGERMEISTER AUSGESCHALTET ✓'
                      : 'SCHARFSCHÜTZEN-ATTENTAT (Minispiel · ab Pate)'
                  }
                  tone="primary"
                  disabled={player.eliminatedMayor}
                  onClick={() => {
                    if (rank.level < 7) {
                      sidAudio.error();
                      showMsg('Erst ab Rang „Pate“ (4.000 Pkt.) möglich!', 'bad');
                      return;
                    }
                    sidAudio.keyClick();
                    onStartSniper(7500, 1800, {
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
                <ActionBtn
                  label={
                    player.eliminatedMayor
                      ? 'ERLEDIGT ✓'
                      : 'FRONTAL-ANGRIFF (Schießerei · ab Pate)'
                  }
                  tone="danger"
                  disabled={player.eliminatedMayor}
                  onClick={() => {
                    if (rank.level < 7) {
                      sidAudio.error();
                      showMsg('Erst ab Rang „Pate“ (4.000 Pkt.) möglich!', 'bad');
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
              </div>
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
