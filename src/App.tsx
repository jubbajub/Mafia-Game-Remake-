/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Building2,
  CloudRain,
  Flag,
  Monitor,
  Music,
  Radio,
  Save,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SID_TRACKS, sidAudio } from './audio/sidAudio';
import { resolveAudioScene } from './audio/sceneResolver';
import { ChicagoMapCanvas } from './canvas/ChicagoMapCanvas';
import { BarJobBoardModal } from './components/BarJobBoardModal';
import { C64BootScreen } from './components/C64BootScreen';
import { CampaignModal } from './components/CampaignModal';
import { CasinoModal } from './components/CasinoModal';
import { ChaseModal } from './components/ChaseModal';
import { CourtModal } from './components/CourtModal';
import { DiskModal } from './components/DiskModal';
import { EmpireModal } from './components/EmpireModal';
import { EventModal, TurfAttackModal } from './components/EventModal';
import { GameOverScreen } from './components/GameOverScreen';
import { HallOfFameModal } from './components/HallOfFameModal';
import { HeistPlannerModal } from './components/HeistPlannerModal';
import { HotwireModal } from './components/HotwireModal';
import { BoatModal } from './components/BoatModal';
import { BreakoutModal } from './components/BreakoutModal';
import { LocationModal } from './components/LocationModal';
import { PressModal } from './components/PressModal';
import { PubJobModal } from './components/PubJobModal';
import { SafeCrackModal } from './components/SafeCrackModal';
import { ShaftHeistModal } from './components/ShaftHeistModal';
import { ShootoutModal } from './components/ShootoutModal';
import { SniperModal } from './components/SniperModal';
import { StealthHeistModal } from './components/StealthHeistModal';
import {
  scaleReward,
  TASK_DIFFICULTY_META,
  TaskDifficultyModal,
} from './components/TaskDifficultyModal';
import { TitleScreen } from './components/TitleScreen';
import { TurnSummaryOverlay } from './components/TurnSummaryOverlay';
import {
  CARS,
  CHICAGO_GRID,
  ESCALATION_LABELS,
  GOOD_IDS,
  GOODS,
  LOCATIONS,
  SPECIALISTS,
} from './game/constants';
import { APP_VERSION, BUILD_DATE } from './game/version';
import {
  addLog,
  advanceContracts,
  advanceWorldEvents,
  checkVictory,
  createInitialGameState,
  deleteSaveSlot,
  drawFromShuffleBag,
  executeAITurn,
  findPath,
  formatDate,
  formatMoney,
  getCar,
  getChaseShields,
  getCombatPower,
  getMaxCargo,
  getNextRank,
  getRank,
  getRelation,
  getTotalGoods,
  getWeapon,
  hasSpecialist,
  isWalkable,
  listSaveSlots,
  loadGameFromSlot,
  processMonthlyLedgerForPlayer,
  randInt,
  resolveRandomEventChoice,
  rollRandomEvent,
  saveGameToSlot,
  setRelation,
} from './game/engine';
import {
  BUSINESS_LEVELS,
  getActiveSupplyChains,
  getBusinessUpgradeCost,
  getCamouflageCost,
  getPlayerNetWorth as getMetaNetWorth,
  markScenarioCompleted,
  recordHallOfFameRun,
  SCENARIOS,
  unlockTrophy,
} from './game/meta';
import {
  acceptBarJobOffer,
  BAR_RETURN_BONUS_MULT,
  getBarTrustTier,
  MAX_ACTIVE_BAR_JOBS,
} from './game/barJobs';
import type {
  ActiveBarJob,
  BarJobOffer,
  CampaignChapterDef,
  CombatEnemy,
  GameConfig,
  GameState,
  HeistApproach,
  HeistPlanState,
  LocationId,
  Player,
  PubJobKind,
  SaveSlotMeta,
  TrophyDef,
} from './game/types';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [booted, setBooted] = useState(false);
  const [crtOn, setCrtOn] = useState(true);
  const initialAudio = sidAudio.getSettings();
  const [sfxOn, setSfxOn] = useState(initialAudio.sfxEnabled);
  const [musicOn, setMusicOn] = useState(initialAudio.musicEnabled);
  const [ambientOn, setAmbientOn] = useState(initialAudio.ambientEnabled);
  const [classicAudioOn, setClassicAudioOn] = useState(initialAudio.classicMode);
  const [sfxVolume, setSfxVolume] = useState(initialAudio.sfxVolume);
  const [musicVolume, setMusicVolume] = useState(initialAudio.musicVolume);
  const [ambientVolume, setAmbientVolume] = useState(initialAudio.ambientVolume);
  const [diskMode, setDiskMode] = useState<'save_load' | 'manual' | null>(null);
  const [saveSlots, setSaveSlots] = useState<Array<SaveSlotMeta | null>>(() =>
    listSaveSlots()
  );
  const [hoveredLoc, setHoveredLoc] = useState<LocationId | null>(null);
  const [sideTab, setSideTab] = useState<'status' | 'jobs' | 'ranks' | 'log'>('status');
  const [showEmpire, setShowEmpire] = useState(false);
  const [showCampaign, setShowCampaign] = useState(false);
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);
  const [pendingBossChapter, setPendingBossChapter] = useState<CampaignChapterDef | null>(null);
  const [barBoardLoc, setBarBoardLoc] = useState<'pub_angel' | 'harbor_bar' | null>(null);
  const [pendingBarOffer, setPendingBarOffer] = useState<{
    offer: BarJobOffer;
    barId: 'pub_angel' | 'harbor_bar';
  } | null>(null);
  const [trophyToast, setTrophyToast] = useState<TrophyDef | null>(null);
  const recordedRunRef = useRef<string | null>(null);

  useEffect(() => {
    if (!showSettingsMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(e.target as Node)) {
        setShowSettingsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSettingsMenu(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSettingsMenu]);

  // Browser-Audio-Kontext automatisch bei erster Benutzerinteraktion entsperren
  useEffect(() => {
    const unlockOnce = () => {
      sidAudio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Aktive Musik- & Ambient-Szene aus dem Spielzustand ableiten
  const resolvedAudio = resolveAudioScene({
    booted,
    gameState,
    showHallOfFame,
    showEmpire,
    showCampaign,
    pendingBossChapter,
    barBoardLoc,
    pendingBarOfferBarId: pendingBarOffer?.barId ?? null,
  });
  const activeTrack = SID_TRACKS[resolvedAudio.scene];

  useEffect(() => {
    sidAudio.setScene(resolvedAudio.scene, resolvedAudio.ambient);
  }, [resolvedAudio.scene, resolvedAudio.ambient]);

  const tryUnlockTrophy = useCallback((id: string) => {
    const res = unlockTrophy(id);
    if (res.unlockedNow && res.trophy) {
      sidAudio.fanfare();
      setTrophyToast(res.trophy);
    }
  }, []);

  useEffect(() => {
    if (!trophyToast) return;
    const t = window.setTimeout(() => setTrophyToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [trophyToast]);

  // Passive Trophäen-Prüfung (Vermögen >= $25k, Lieferkette aktiv, Monopol)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'PLAYING') return;
    const cur = gameState.players[gameState.currentPlayerIndex];
    if (!cur || cur.isAI) return;
    if (getMetaNetWorth(cur) >= 25000) {
      tryUnlockTrophy('rich_25k');
    }
    if (getActiveSupplyChains(gameState.territories, cur.id).length >= 1) {
      tryUnlockTrophy('supply_baron');
    }
    if (
      Object.values(gameState.territories).some(
        (t) => t?.ownerId === cur.id && t.type === 'owned' && (t.level ?? 1) >= 4
      )
    ) {
      tryUnlockTrophy('monopoly_king');
    }
  }, [gameState, tryUnlockTrophy]);

  // Automatischer Hall-of-Fame-Eintrag bei GAME_OVER (einmalig pro Partie)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'GAME_OVER') return;
    const runKey = `${gameState.round}_${gameState.year}_${gameState.month}_${gameState.winnerId ?? 'none'}_${gameState.winReason ?? ''}`;
    if (recordedRunRef.current === runKey) return;
    recordedRunRef.current = runKey;

    const humans = gameState.players.filter((pl) => !pl.isAI);
    const best = [...(humans.length > 0 ? humans : gameState.players)].sort(
      (a, b) => b.points - a.points || getMetaNetWorth(b) - getMetaNetWorth(a)
    )[0];
    if (!best) return;
    const won = gameState.winnerId === best.id;
    const scenarioId = gameState.scenarioId ?? 'classic';
    const scenarioName = SCENARIOS[scenarioId]?.name ?? 'Klassik 1925';
    recordHallOfFameRun(
      {
        playerName: best.name,
        scenarioName,
        year: gameState.year,
        rounds: gameState.round,
        points: best.points,
        netWorth: getMetaNetWorth(best),
        rankTitle: getRank(best.points).title,
        victory: won,
        endless: Boolean(gameState.endlessMode),
      },
      scenarioId
    );
    if (won && gameState.scenarioId === 'fbi_hunt') {
      tryUnlockTrophy('fbi_survivor');
    }
  }, [gameState, tryUnlockTrophy]);

  const applyVictoryOrChoice = (
    next: GameState,
    victory: { winnerId: number; reason: string }
  ): GameState => {
    const winner = next.players.find((pl) => pl.id === victory.winnerId);
    sidAudio.rankUp();
    if (winner && !winner.isAI && !next.endlessMode) {
      return {
        ...next,
        endlessChoicePending: victory,
        turnSummary: null,
      };
    }
    return {
      ...next,
      phase: 'GAME_OVER',
      winnerId: victory.winnerId,
      winReason: victory.reason,
      turnSummary: null,
    };
  };

  const handleUpgradeBusiness = (locId: LocationId) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      const terr = prev.territories[locId];
      if (!terr || terr.ownerId !== p.id || terr.type !== 'owned') return prev;
      const curLvl = (terr.level ?? 1) as 1 | 2 | 3 | 4;
      if (curLvl >= 4) return prev;
      const nextLvl = (curLvl + 1) as 2 | 3 | 4;
      const loc = LOCATIONS[locId];
      const cost = getBusinessUpgradeCost(loc.buyPrice ?? 2500, curLvl);
      if (p.cash < cost) return prev;
      sidAudio.cash();
      const updatedPlayer: Player = {
        ...p,
        cash: p.cash - cost,
        points: p.points + nextLvl * 45,
      };
      const next: GameState = {
        ...prev,
        players: prev.players.map((pl, i) =>
          i === prev.currentPlayerIndex ? updatedPlayer : pl
        ),
        territories: {
          ...prev.territories,
          [locId]: { ...terr, level: nextLvl },
        },
      };
      return addLog(
        next,
        `IMPERIUM: ${p.name} baut ${loc.shortName} auf Stufe ${nextLvl} (${BUSINESS_LEVELS[nextLvl].name}) aus (-${formatMoney(cost)}).`,
        'good'
      );
    });
  };

  const handleToggleCamouflage = (locId: LocationId) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      const terr = prev.territories[locId];
      if (!terr || terr.ownerId !== p.id || terr.type !== 'owned' || terr.camouflaged) return prev;
      const loc = LOCATIONS[locId];
      const cost = getCamouflageCost(loc.buyPrice ?? 2500);
      if (p.cash < cost) return prev;
      sidAudio.cash();
      const updatedPlayer: Player = {
        ...p,
        cash: p.cash - cost,
        points: p.points + 35,
      };
      const next: GameState = {
        ...prev,
        players: prev.players.map((pl, i) =>
          i === prev.currentPlayerIndex ? updatedPlayer : pl
        ),
        territories: {
          ...prev.territories,
          [locId]: { ...terr, camouflaged: true },
        },
      };
      return addLog(
        next,
        `TARN-FASSADE: ${loc.shortName} läuft nun über Scheinfirmen (-3% Fahndung/Monat).`,
        'info'
      );
    });
  };

  const handleRetireEndless = () => {
    setShowEmpire(false);
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      sidAudio.fanfare();
      return {
        ...prev,
        phase: 'GAME_OVER',
        winnerId: p.id,
        winReason: `${p.name} zieht sich als ungeschlagener Endlos-Pate in die Ruhmeshalle zurück!`,
      };
    });
  };

  const refreshSlots = useCallback(() => {
    setSaveSlots(listSaveSlots());
  }, []);

  const toggleSfx = () => {
    sidAudio.unlock();
    const next = !sfxOn;
    setSfxOn(next);
    sidAudio.setSfxEnabled(next);
    if (next) sidAudio.keyClick();
  };

  const toggleMusic = () => {
    sidAudio.unlock();
    const next = !musicOn;
    setMusicOn(next);
    sidAudio.setMusicEnabled(next);
  };

  const toggleAmbient = () => {
    sidAudio.unlock();
    const next = !ambientOn;
    setAmbientOn(next);
    sidAudio.setAmbientEnabled(next);
  };

  const toggleClassicAudio = () => {
    sidAudio.unlock();
    const next = !classicAudioOn;
    setClassicAudioOn(next);
    sidAudio.setClassicMode(next);
    if (sfxOn) sidAudio.keyClick();
  };

  const handleMusicVolume = (val: number) => {
    sidAudio.unlock();
    setMusicVolume(val);
    sidAudio.setMusicVolume(val);
    if (val > 0 && !musicOn) {
      setMusicOn(true);
      sidAudio.setMusicEnabled(true);
    }
  };

  const handleAmbientVolume = (val: number) => {
    sidAudio.unlock();
    setAmbientVolume(val);
    sidAudio.setAmbientVolume(val);
    if (val > 0 && !ambientOn) {
      setAmbientOn(true);
      sidAudio.setAmbientEnabled(true);
    }
  };

  const handleSfxVolume = (val: number) => {
    sidAudio.unlock();
    setSfxVolume(val);
    sidAudio.setSfxVolume(val);
    if (val > 0 && !sfxOn) {
      setSfxOn(true);
      sidAudio.setSfxEnabled(true);
    }
  };

  const handleStartGame = (config: GameConfig) => {
    recordedRunRef.current = null;
    setShowEmpire(false);
    setShowCampaign(false);
    setPendingBossChapter(null);
    setBarBoardLoc(null);
    setPendingBarOffer(null);
    setGameState(createInitialGameState(config));
    setSideTab('status');
  };

  const hasAnyModal = (s: GameState | null) =>
    Boolean(
      !s ||
        s.activeLocation ||
        s.activeCombat ||
        s.activeCasino ||
        s.activeCourt ||
        s.activeHeistPlan ||
        s.activeSafeCrack ||
        s.activeChase ||
        s.activeHotwire ||
        s.activePress ||
        s.activeBoat ||
        s.activeBreakout ||
        s.activeSniper ||
        s.activeStealth ||
        s.activePubJob ||
        s.activeShaftHeist ||
        s.activeEvent ||
        s.activeTurfAttack ||
        s.turnSummary ||
        s.endlessChoicePending ||
        showEmpire ||
        showCampaign ||
        showHallOfFame ||
        pendingBossChapter ||
        barBoardLoc ||
        pendingBarOffer
    );

  // --- Verhaftung / Gericht auslösen (mit Consigliere-Rabatt) ---
  const triggerArrest = useCallback((charge: string, baseSentence: number) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      const rank = getRank(p.points);
      const hasLawyer = hasSpecialist(p, 'lawyer');
      const mult = hasLawyer ? 0.7 : 1;
      const bailCost = Math.max(180, Math.round((baseSentence * 360 + rank.level * 120) * mult));
      const lawyerCost = Math.round(bailCost * 0.55);
      const bribeCost = Math.round(bailCost * 0.7);
      return {
        ...prev,
        activeLocation: null,
        activeCasino: false,
        activeCombat: null,
        activeHeistPlan: null,
        activeSafeCrack: null,
        activeChase: null,
        activeHotwire: null,
        activePress: null,
        activeBoat: null,
        activeBreakout: null,
        activeSniper: null,
        activeStealth: null,
        activePubJob: null,
        activeCourt: {
          playerId: p.id,
          charge,
          bailCost,
          lawyerCost,
          bribeCost,
          baseSentence,
          hasConsigliere: hasLawyer,
          resolved: false,
        },
      };
    });
  }, []);

  // --- Kampf starten ---
  const startCombat = useCallback((enemy: CombatEnemy) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        activeLocation: null,
        activeCasino: false,
        activeHeistPlan: null,
        activeSafeCrack: null,
        activeCombat: {
          enemy,
          playerCover: false,
          round: 1,
          log: [`${enemy.name} eröffnet das Feuer! Wähle deine Taktik.`],
          finished: false,
        },
      };
    });
  }, []);

  // --- Überfall-Planer starten ---
  const startHeistPlan = useCallback((plan: HeistPlanState) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        activeLocation: null,
        activeHeistPlan: plan,
      };
    });
  }, []);

  // --- Taktik aus Überfall-Planer ausführen ---
  const handleSelectHeistApproach = (approach: HeistApproach) => {
    setGameState((prev) => {
      if (!prev || !prev.activeHeistPlan) return prev;
      const plan = prev.activeHeistPlan;
      let p = { ...prev.players[prev.currentPlayerIndex] };
      const hasSafe = hasSpecialist(p, 'safecracker');
      const hasLawyer = hasSpecialist(p, 'lawyer');
      const discount = (hasLawyer ? 0.7 : 1) * (prev.worldEffect?.bribeDiscount ? 0.75 : 1);
      const bribeCost = Math.max(80, Math.round(plan.bribeCost * discount));

      if (approach === 'bribe') {
        if (p.cash < bribeCost) return prev;
        p = { ...p, cash: p.cash - bribeCost };
      }

      const nextPlayers = prev.players.map((pl, i) =>
        i === prev.currentPlayerIndex ? p : pl
      );

      // 1. Autodiebstahl -> Kurzschließen-Minispiel
      if (plan.target === 'car_theft') {
        const stolen = CARS[Math.random() < (approach === 'bribe' ? 0.45 : 0.72) ? 0 : 1];
        return {
          ...prev,
          players: nextPlayers,
          activeHeistPlan: null,
          activeHotwire: {
            carId: stolen.id,
            carName: stolen.name,
            approach,
          },
        };
      }

      const rawLoot = randInt(plan.baseLootMin, plan.baseLootMax);
      const safeBonus = hasSafe ? 1.2 : 1;

      // 2. Geldtransporter -> direkt Gefecht (+ Chase danach!)
      if (plan.target === 'armored') {
        const weaken = approach === 'bribe' ? 0.7 : 1;
        const lootMult = approach === 'brutal' ? 1.2 : 1;
        return {
          ...prev,
          players: nextPlayers,
          activeHeistPlan: null,
          activeCombat: {
            enemy: {
              name: 'Geldtransporter-Eskorte',
              type: 'armored',
              hp: Math.round(plan.enemyHp * weaken),
              maxHp: Math.round(plan.enemyHp * weaken),
              power: Math.round(plan.enemyPower * weaken),
              count: 4,
              rewardCash: Math.round(rawLoot * lootMult),
              rewardPoints: plan.rewardPoints,
              wantedGain: approach === 'bribe' ? Math.round(plan.wantedGain * 0.65) : plan.wantedGain,
              triggerChaseOnWin: true,
              onWinAction: 'armored_heist',
            },
            playerCover: false,
            round: 1,
            log: [
              approach === 'bribe'
                ? 'Insider-Tipp greift! Die Eskorte ist überrascht und 30% schwächer!'
                : 'Frontalangriff auf den Geldtransporter (+20% Beute)!',
            ],
            finished: false,
          },
        };
      }

      // 3. Bank / Juwelier / Postzug: Brachial -> sofort Schießerei (+ Chase!)
      if (approach === 'brutal') {
        const actionMap = {
          bank: 'bank_heist',
          jeweler: 'jeweler_heist',
          train: 'train_heist',
        } as const;
        return {
          ...prev,
          players: nextPlayers,
          activeHeistPlan: null,
          activeCombat: {
            enemy: {
              name: `${plan.title.split('—')[0].trim()} Wachen`,
              type: plan.target === 'bank' ? 'police' : 'guard',
              hp: plan.enemyHp,
              maxHp: plan.enemyHp,
              power: plan.enemyPower,
              count: 3,
              rewardCash: Math.round(rawLoot * 1.2),
              rewardPoints: plan.rewardPoints + 80,
              wantedGain: plan.wantedGain + 8,
              triggerChaseOnWin: true,
              onWinAction: actionMap[plan.target],
            },
            playerCover: false,
            round: 1,
            log: ['Brachialer Überfall (+20% Beute)! Alarm schrillt!'],
            finished: false,
          },
        };
      }

      // 4. Bank / Juwelier / Postzug: Leise oder Bestechung -> Tresorknacker-Minispiel!
      const isBribe = approach === 'bribe';
      const baseZone = plan.target === 'jeweler' ? 16 : 13;
      const zoneWidth = Math.round(baseZone * (hasSafe ? 1.5 : 1) * (isBribe ? 1.35 : 1));
      const speed = (plan.target === 'jeweler' ? 3.5 : 4.2) * (isBribe ? 0.78 : 1);
      const stages = plan.target === 'jeweler' ? 2 : 3;
      const actionMap = {
        bank: 'bank_heist',
        jeweler: 'jeweler_heist',
        train: 'train_heist',
      } as const;

      const nextSafe = {
        target: plan.target,
        title: plan.title.split('—')[0].trim(),
        stages,
        zoneWidth,
        speed,
        lootCash: Math.round(rawLoot * safeBonus),
        rewardPoints: plan.rewardPoints,
        wantedGain: Math.round(plan.wantedGain * (isBribe ? 0.45 : 0.65)),
        fallbackEnemy: {
          name: 'Alarmierte Wachen',
          type: plan.target === 'bank' ? ('police' as const) : ('guard' as const),
          hp: Math.round(plan.enemyHp * (isBribe ? 0.75 : 1)),
          maxHp: Math.round(plan.enemyHp * (isBribe ? 0.75 : 1)),
          power: Math.round(plan.enemyPower * (isBribe ? 0.75 : 1)),
          count: 3,
          rewardCash: Math.round(rawLoot * safeBonus),
          rewardPoints: plan.rewardPoints,
          wantedGain: plan.wantedGain,
          triggerChaseOnWin: true,
          onWinAction: actionMap[plan.target],
        },
      };

      // Bestechung -> direkt zum Tresor; Leise -> zuerst Schleich-Einbruch!
      if (isBribe) {
        return {
          ...prev,
          players: nextPlayers,
          activeHeistPlan: null,
          activeSafeCrack: nextSafe,
        };
      }

      return {
        ...prev,
        players: nextPlayers,
        activeHeistPlan: null,
        activeStealth: {
          target: plan.target,
          title: plan.title.split('—')[0].trim(),
          nextSafe,
          fallbackEnemy: nextSafe.fallbackEnemy,
        },
      };
    });
  };

  // --- Spieler bewegen ---
  const movePlayerTo = useCallback((tx: number, ty: number) => {
    setGameState((prev) => {
      if (!prev || prev.phase !== 'PLAYING' || hasAnyModal(prev)) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      if (!p || !p.alive || p.isAI) return prev;
      if (p.jailTurns > 0) {
        sidAudio.error();
        return addLog(prev, `${p.name} sitzt noch ${p.jailTurns} Monat(e) im Knast.`, 'bad');
      }

      if (p.x === tx && p.y === ty) {
        const tile = CHICAGO_GRID[ty][tx];
        if (tile.locationId) {
          sidAudio.enterBuilding();
          return { ...prev, activeLocation: tile.locationId };
        }
        return prev;
      }

      const path = findPath(p.x, p.y, tx, ty);
      if (!path || path.length === 0) {
        sidAudio.error();
        return prev;
      }
      if (path.length > p.movesLeft) {
        sidAudio.error();
        return addLog(
          prev,
          `Zu weit entfernt (${path.length} Felder, nur ${p.movesLeft} BP übrig).`,
          'warn'
        );
      }

      sidAudio.stepMove(Boolean(p.carId && p.carCondition > 15));

      const updatedPlayer: Player = {
        ...p,
        x: tx,
        y: ty,
        movesLeft: p.movesLeft - path.length,
        carCondition: p.carId ? Math.max(10, p.carCondition - 1) : p.carCondition,
      };

      let next: GameState = {
        ...prev,
        players: prev.players.map((pl, i) =>
          i === prev.currentPlayerIndex ? updatedPlayer : pl
        ),
      };

      // 1. Geldtransporter -> Überfall-Planer!
      if (next.armoredCar.active && next.armoredCar.x === tx && next.armoredCar.y === ty) {
        sidAudio.siren();
        const loot = next.armoredCar.loot ?? 6200;
        return {
          ...next,
          activeHeistPlan: {
            target: 'armored',
            title: 'Geldtransporter — Abfangjagd',
            subtitle: 'Pflicht-Coup für den Sofortsieg „Chef d. Unterwelt“',
            baseLootMin: loot,
            baseLootMax: loot,
            bribeCost: 900,
            enemyHp: next.difficulty === 'hard' ? 190 : 155,
            enemyPower: next.difficulty === 'hard' ? 44 : 34,
            rewardPoints: 980,
            wantedGain: 35,
          },
        };
      }

      // 2. Polizei-Straßensperre erwischt?
      if (
        next.roadblock?.active &&
        next.roadblock.x === tx &&
        next.roadblock.y === ty &&
        (updatedPlayer.wanted >= 18 || getTotalGoods(updatedPlayer) > 0)
      ) {
        sidAudio.siren();
        return {
          ...next,
          activeChase: {
            reason: 'Polizei-Straßensperre durchbrochen!',
            durationSec: 9,
            speedMult: 0.95 + next.escalation * 0.08,
            shields: getChaseShields(updatedPlayer),
            pendingCash: 0,
            pendingPoints: 140,
          },
        };
      }

      // 3. Polizeistreife getroffen bei Fahndung >= 20?
      if (
        next.police.active &&
        next.police.x === tx &&
        next.police.y === ty &&
        updatedPlayer.wanted >= 20
      ) {
        sidAudio.siren();
        return {
          ...next,
          activeCombat: {
            enemy: {
              name: 'Chicago Police Streife',
              type: 'police',
              hp: 65 + Math.round(updatedPlayer.wanted * 0.6),
              maxHp: 65 + Math.round(updatedPlayer.wanted * 0.6),
              power: 18 + Math.round(updatedPlayer.wanted * 0.25),
              count: 2,
              rewardCash: 0,
              rewardPoints: 180,
              wantedGain: 20,
              onWinAction: 'police_escape',
            },
            playerCover: false,
            round: 1,
            log: ['„HALT! POLIZEI!“ Eine Streife stellt dich!'],
            finished: false,
          },
        };
      }

      // 4. Gebäude betreten
      const tile = CHICAGO_GRID[ty][tx];
      if (tile.locationId) {
        sidAudio.enterBuilding();
        next.activeLocation = tile.locationId;
      }

      return next;
    });
  }, []);

  // --- Zug beenden ---
  const endTurn = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.phase !== 'PLAYING') return prev;
      const aliveIdx = prev.players
        .map((p, i) => (p.alive ? i : -1))
        .filter((i) => i >= 0);
      if (aliveIdx.length === 0) return prev;

      const { state: ledgered, summary } = processMonthlyLedgerForPlayer(
        prev,
        prev.currentPlayerIndex
      );

      let nextState = ledgered;
      if (summary.rankUp) {
        sidAudio.rankUp();
        nextState = addLog(
          nextState,
          `RANG-AUFSTIEG: ${summary.playerName} ist nun ${summary.rankUp}!`,
          'good'
        );
      }
      if (summary.foreclosed) {
        sidAudio.lossJingle();
        nextState = addLog(
          nextState,
          `PFÄNDUNG! ${summary.playerName} verliert alles an Kredit-Hai Tony!`,
          'bad'
        );
      }

      let nextIdx = (nextState.currentPlayerIndex + 1) % nextState.players.length;
      let wrapped = nextIdx <= nextState.currentPlayerIndex;
      let guard = 0;
      while (!nextState.players[nextIdx].alive && guard < nextState.players.length) {
        nextIdx = (nextIdx + 1) % nextState.players.length;
        if (nextIdx === 0) wrapped = true;
        guard += 1;
      }

      if (wrapped || aliveIdx.length === 1) {
        let nextMonth = nextState.month + 1;
        let nextYear = nextState.year;
        if (nextMonth > 12) {
          nextMonth = 1;
          nextYear += 1;
        }
        nextState = {
          ...nextState,
          round: nextState.round + 1,
          month: nextMonth,
          year: nextYear,
        };
        nextState = advanceWorldEvents(nextState);
        summary.headline = nextState.worldEffect;
        summary.escalationLabel = ESCALATION_LABELS[nextState.escalation].label;
      }

      nextState = {
        ...nextState,
        currentPlayerIndex: nextIdx,
        activeLocation: null,
        activeCasino: false,
        actionsTakenThisTurn: 0,
        pubJobDoneThisTurn: false,
      };

      const victory = checkVictory(nextState);
      if (victory) {
        return applyVictoryOrChoice(nextState, victory);
      }

      const wasHuman = !prev.players[prev.currentPlayerIndex].isAI;
      return {
        ...nextState,
        turnSummary: wasHuman ? summary : null,
      };
    });
  }, []);

  // --- Nach TurnSummary optionales interaktives Event für den nächsten Menschen würfeln ---
  const handleCloseTurnSummary = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const cur = prev.players[prev.currentPlayerIndex];
      const next: GameState = { ...prev, turnSummary: null };
      if (cur && !cur.isAI && cur.alive && !prev.activeTurfAttack) {
        const ev = rollRandomEvent(next, cur);
        if (ev) {
          return { ...next, activeEvent: ev };
        }
      }
      return next;
    });
  };

  // --- KI-Zug automatisch ausführen ---
  useEffect(() => {
    if (!gameState || gameState.phase !== 'PLAYING' || hasAnyModal(gameState)) return;
    const cur = gameState.players[gameState.currentPlayerIndex];
    if (!cur || !cur.isAI) return;

    const timer = window.setTimeout(() => {
      let triggeredAttack = false;
      setGameState((prev) => {
        if (!prev) return prev;
        const after = executeAITurn(prev, prev.currentPlayerIndex);
        if (after.activeTurfAttack) {
          triggeredAttack = true;
          sidAudio.alarm();
        }
        return after;
      });
      window.setTimeout(() => {
        if (!triggeredAttack) {
          endTurn();
        }
      }, 300);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [gameState, endTurn]);

  // --- Tastatursteuerung ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'Escape' && diskMode) {
        setDiskMode(null);
        return;
      }
      if (!gameState || gameState.phase !== 'PLAYING') return;

      if (gameState.turnSummary && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        sidAudio.keyClick();
        handleCloseTurnSummary();
        return;
      }

      if (hasAnyModal(gameState) || diskMode) return;

      const p = gameState.players[gameState.currentPlayerIndex];
      if (!p || p.isAI) return;

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        if (isWalkable(p.x, p.y - 1)) movePlayerTo(p.x, p.y - 1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        if (isWalkable(p.x, p.y + 1)) movePlayerTo(p.x, p.y + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        if (isWalkable(p.x - 1, p.y)) movePlayerTo(p.x - 1, p.y);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        if (isWalkable(p.x + 1, p.y)) movePlayerTo(p.x + 1, p.y);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const tile = CHICAGO_GRID[p.y][p.x];
        if (tile.locationId) {
          sidAudio.enterBuilding();
          setGameState((prev) =>
            prev ? { ...prev, activeLocation: tile.locationId ?? null } : prev
          );
        } else {
          sidAudio.keyClick();
          endTurn();
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        sidAudio.keyClick();
        endTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, diskMode, movePlayerTo, endTurn]);

  // --- Spieler-Update-Helfer ---
  const handleUpdatePlayer = (
    updater: (p: Player) => Player,
    logText: string,
    tone: 'info' | 'good' | 'bad' | 'warn' = 'info',
    extra?: (s: GameState) => GameState
  ) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const oldP = prev.players[prev.currentPlayerIndex];
      const newP = updater(oldP);
      let next: GameState = {
        ...prev,
        players: prev.players.map((pl, i) =>
          i === prev.currentPlayerIndex ? newP : pl
        ),
      };
      if (extra) next = extra(next);
      next = addLog(next, logText, tone);
      if (getRank(newP.points).level > getRank(oldP.points).level) {
        sidAudio.rankUp();
        next = addLog(
          next,
          `RANG-AUFSTIEG! ${newP.name} ist jetzt ${getRank(newP.points).title}!`,
          'good'
        );
      }
      return next;
    });
  };

  // --- Schießerei-Runde ---
  const handleCombatAction = (
    action: 'fire' | 'cover' | 'dynamite' | 'flee',
    accMult: number
  ) => {
    setGameState((prev) => {
      if (!prev || !prev.activeCombat) return prev;
      const combat = { ...prev.activeCombat, log: [...prev.activeCombat.log] };
      const enemy = { ...combat.enemy };
      const p = { ...prev.players[prev.currentPlayerIndex] };
      const pPower = getCombatPower(p);

      if (action === 'flee') {
        const carBonus = p.carId && p.carCondition > 20 ? 0.22 : 0;
        if (Math.random() < 0.48 + carBonus) {
          combat.finished = true;
          combat.outcome = 'fled';
          combat.log.unshift('Du entkommst im Kugelhagel in eine Seitengasse!');
          return { ...prev, activeCombat: combat };
        }
        combat.log.unshift('Flucht misslungen! Der Gegner deckt dich mit Feuer ein.');
      } else if (action === 'cover') {
        combat.playerCover = true;
        combat.log.unshift('Du gehst in Deckung (halber Schaden in dieser Runde).');
      } else if (action === 'dynamite' && p.dynamite > 0) {
        p.dynamite -= 1;
        const dmg = randInt(58, 95);
        enemy.hp = Math.max(0, enemy.hp - dmg);
        combat.log.unshift(`BOOOOM! Dynamit richtet ${dmg} Schaden an!`);
      } else if (action === 'fire') {
        const base = Math.max(8, Math.round(pPower * 0.55));
        const dmg = Math.max(
          5,
          Math.round(randInt(Math.round(base * 0.75), Math.round(base * 1.25)) * accMult)
        );
        enemy.hp = Math.max(0, enemy.hp - dmg);
        const tag = accMult >= 1.45 ? ' (KRITISCH!)' : '';
        combat.log.unshift(`Du triffst ${enemy.name} für ${dmg} Schaden${tag}!`);
      }

      if (enemy.hp <= 0) {
        sidAudio.fanfare();
        combat.finished = true;
        combat.outcome = 'win';
        combat.enemy = enemy;
        combat.lootWon = enemy.rewardCash;
        combat.pointsWon = enemy.rewardPoints;
        combat.log.unshift(
          `SIEG! Beute: ${formatMoney(enemy.rewardCash)} · +${enemy.rewardPoints} Punkte!`
        );
        return {
          ...prev,
          players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
          activeCombat: combat,
        };
      }

      const rawEnemyDmg = randInt(
        Math.max(4, Math.round(enemy.power * 0.4)),
        Math.max(8, Math.round(enemy.power * 0.85))
      );
      const dmgTaken = Math.max(
        2,
        Math.round(rawEnemyDmg * (combat.playerCover ? 0.45 : 1) * (p.armorVest ? 0.78 : 1))
      );
      p.hp = Math.max(0, p.hp - dmgTaken);
      if (p.carId) p.carCondition = Math.max(10, p.carCondition - randInt(2, 6));
      sidAudio.hit();
      combat.log.unshift(`${enemy.name} trifft dich für -${dmgTaken} HP!`);
      combat.playerCover = false;
      combat.round += 1;
      combat.enemy = enemy;

      if (p.hp <= 0) {
        sidAudio.lossJingle();
        combat.finished = true;
        if (enemy.type === 'police' || enemy.type === 'guard') {
          p.hp = 35;
          combat.outcome = 'arrested';
          combat.log.unshift('Schwer verletzt! Die Polizei legt dir Handschellen an.');
        } else {
          p.hp = 20;
          p.cash = Math.round(p.cash * 0.5);
          p.x = LOCATIONS.hospital.x;
          p.y = LOCATIONS.hospital.y;
          combat.outcome = 'fled';
          combat.log.unshift('Du erwachst im St. Mercy Hospital (halbes Bargeld weg)!');
        }
      }

      return {
        ...prev,
        players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
        activeCombat: combat,
      };
    });
  };

  const handleFinishCombat = () => {
    setGameState((prev) => {
      if (!prev || !prev.activeCombat) return prev;
      const { outcome, enemy } = prev.activeCombat;
      let next: GameState = { ...prev, activeCombat: null };
      let p = { ...next.players[next.currentPlayerIndex] };

      if (outcome === 'win') {
        // Bei großen Überfällen mit triggerChaseOnWin -> Chicago Chase Flucht!
        if (enemy.triggerChaseOnWin) {
          const tagMap = {
            bank_heist: 'bank',
            jeweler_heist: 'jeweler',
            train_heist: 'train',
            armored_heist: 'armored',
          } as const;
          const tag =
            enemy.onWinAction && enemy.onWinAction in tagMap
              ? tagMap[enemy.onWinAction as keyof typeof tagMap]
              : undefined;
          p.wanted = Math.min(100, p.wanted + enemy.wantedGain);
          p.shootoutsWon += 1;
          next.players = next.players.map((pl, i) =>
            i === next.currentPlayerIndex ? p : pl
          );
          sidAudio.siren();
          return {
            ...next,
            activeChase: {
              reason: `Flucht nach ${enemy.name}!`,
              durationSec: tag === 'armored' || tag === 'bank' ? 11 : 9,
              speedMult: 0.95 + next.escalation * 0.08,
              shields: getChaseShields(p),
              pendingCash: enemy.rewardCash,
              pendingPoints: enemy.rewardPoints,
              pendingTag: tag,
            },
          };
        }

        p.cash += enemy.rewardCash;
        p.points += enemy.rewardPoints;
        p.wanted = Math.min(100, p.wanted + enemy.wantedGain);
        p.shootoutsWon += 1;
        p.crimesCommitted += 1;

        if (enemy.onWinAction === 'mayor_hit') p.eliminatedMayor = true;
        if (enemy.onWinAction === 'campaign_boss') {
          const beaten = enemy.campaignChapter ?? p.campaignChapter ?? 1;
          p.campaignChapter = Math.min(6, Math.max(p.campaignChapter ?? 1, beaten + 1));
          p.campaignStats = {
            ...p.campaignStats,
            bossesDefeated: (p.campaignStats?.bossesDefeated ?? 0) + 1,
          };
          if (beaten === 1) tryUnlockTrophy('chapter_1');
          if (beaten >= 5) tryUnlockTrophy('chapter_5');
        }
        tryUnlockTrophy('first_blood');
        if (enemy.onWinAction === 'extort_takeover' && enemy.locationId) {
          const def = LOCATIONS[enemy.locationId];
          next.territories = {
            ...next.territories,
            [enemy.locationId]: {
              ownerId: p.id,
              type: 'protection',
              income: def.baseProtectionIncome ?? 400,
            },
          };
          p = advanceContracts(p, { type: 'extort_territory' }).player;
        }
        if (enemy.rivalPlayerId !== undefined) {
          next.relations = setRelation(next.relations, p.id, enemy.rivalPlayerId, {
            status: 'war',
            truceTurns: 0,
            tension: 95,
          });
        }

        const c1 = advanceContracts(p, { type: 'win_shootout' });
        const c2 = advanceContracts(c1.player, { type: 'earn_cash', amount: enemy.rewardCash });
        if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
        p = c2.player;

        next.players = next.players.map((pl, i) =>
          i === next.currentPlayerIndex ? p : pl
        );
        next = addLog(
          next,
          `${enemy.onWinAction === 'campaign_boss' ? 'KAPITEL-BOSS BESIEGT: ' : ''}${p.name} besiegt ${enemy.name}! (+${formatMoney(enemy.rewardCash)}, +${enemy.rewardPoints} Pkt.)`,
          'good'
        );

        const victory = checkVictory(next);
        if (victory) {
          return applyVictoryOrChoice(next, victory);
        }
        return next;
      }

      if (outcome === 'arrested') {
        const rank = getRank(p.points);
        const sent = enemy.onWinAction === 'bank_heist' ? 4 : 2;
        const hasLawyer = hasSpecialist(p, 'lawyer');
        const bail = Math.max(280, Math.round((sent * 420 + rank.level * 150) * (hasLawyer ? 0.7 : 1)));
        return {
          ...next,
          activeCourt: {
            playerId: p.id,
            charge: `Bewaffneter Widerstand (${enemy.name})`,
            bailCost: bail,
            lawyerCost: Math.round(bail * 0.55),
            bribeCost: Math.round(bail * 0.7),
            baseSentence: sent,
            hasConsigliere: hasLawyer,
            resolved: false,
          },
        };
      }

      // Bei Niederlage/Flucht im Turf-Defend verliert Spieler das Gebiet
      if (enemy.onWinAction === 'turf_defend' && enemy.locationId && enemy.rivalPlayerId !== undefined) {
        const def = LOCATIONS[enemy.locationId];
        next.territories = {
          ...next.territories,
          [enemy.locationId]: {
            ownerId: enemy.rivalPlayerId,
            type: 'protection',
            income: def.baseProtectionIncome ?? 350,
          },
        };
        return addLog(next, `Revier ${def.shortName} ging an den Rivalen verloren!`, 'bad');
      }

      return addLog(next, `${p.name} bricht das Gefecht ab.`, 'warn');
    });
  };

  // --- Revier-Angriff (KI-Bandenkrieg) entscheiden ---
  const handleTurfAttackDecision = (choice: 'fight' | 'gang' | 'surrender') => {
    setGameState((prev) => {
      if (!prev || !prev.activeTurfAttack) return prev;
      const atk = prev.activeTurfAttack;
      const terr = prev.territories[atk.locationId];
      const defenderIdx = prev.players.findIndex((p) => p.id === terr?.ownerId);
      if (defenderIdx < 0) return { ...prev, activeTurfAttack: null };

      const defender = prev.players[defenderIdx];
      const loc = LOCATIONS[atk.locationId];

      if (choice === 'fight') {
        return {
          ...prev,
          currentPlayerIndex: defenderIdx,
          activeTurfAttack: null,
          activeCombat: {
            enemy: {
              name: `${atk.attackerName}s Bande`,
              type: 'rival',
              hp: atk.enemyHp,
              maxHp: atk.enemyHp,
              power: atk.enemyPower,
              count: 3,
              rivalPlayerId: atk.attackerId,
              rewardCash: 450,
              rewardPoints: 260,
              wantedGain: 10,
              locationId: atk.locationId,
              onWinAction: 'turf_defend',
            },
            playerCover: false,
            round: 1,
            log: [`Verteidige ${loc.name} gegen ${atk.attackerName}!`],
            finished: false,
          },
        };
      }

      if (choice === 'gang') {
        const power = getCombatPower(defender);
        const chance = Math.min(0.85, Math.max(0.2, 0.45 + (power - atk.enemyPower) * 0.014));
        if (Math.random() < chance) {
          sidAudio.fanfare();
          const updatedDef = { ...defender, points: defender.points + 160 };
          let next: GameState = {
            ...prev,
            activeTurfAttack: null,
            players: prev.players.map((pl, i) => (i === defenderIdx ? updatedDef : pl)),
          };
          next = addLog(
            next,
            `Deine Bande schlägt ${atk.attackerName} bei ${loc.shortName} zurück! (+160 Pkt.)`,
            'good'
          );
          return next;
        }
      }

      // Verloren oder aufgegeben
      sidAudio.lossJingle();
      const next: GameState = {
        ...prev,
        activeTurfAttack: null,
        territories: {
          ...prev.territories,
          [atk.locationId]: {
            ownerId: atk.attackerId,
            type: 'protection',
            income: loc.baseProtectionIncome ?? 350,
          },
        },
      };
      return addLog(
        next,
        `${atk.attackerName} übernimmt das Schutzgeld bei ${loc.shortName}!`,
        'bad'
      );
    });
  };

  // --- Gerichtsentscheidung ---
  const handleCourtDecision = (choice: 'bail' | 'lawyer' | 'bribe' | 'serve') => {
    setGameState((prev) => {
      if (!prev || !prev.activeCourt) return prev;
      const c = { ...prev.activeCourt };
      const p = { ...prev.players[prev.currentPlayerIndex] };

      if (choice === 'bail') {
        p.cash -= c.bailCost;
        p.wanted = Math.max(0, p.wanted - 25);
        c.resolved = true;
        c.resultText = `Kaution von ${formatMoney(c.bailCost)} bezahlt. Sofort frei!`;
      } else if (choice === 'lawyer') {
        p.cash -= c.lawyerCost;
        const winChance = c.hasConsigliere ? 0.85 : 0.65;
        if (Math.random() < winChance) {
          sidAudio.fanfare();
          p.wanted = Math.max(0, p.wanted - 20);
          c.resolved = true;
          c.resultText = 'FREISPRUCH! Dein Anwalt zerlegt die Beweise der Polizei.';
        } else {
          sidAudio.jailDoor();
          p.jailTurns = Math.max(1, c.baseSentence - 1);
          p.movesLeft = 0;
          p.x = LOCATIONS.police.x;
          p.y = LOCATIONS.police.y;
          c.resolved = true;
          c.resultText = `Strafmilderung: ${p.jailTurns} Monat(e) Gefängnis.`;
        }
      } else if (choice === 'bribe') {
        p.cash -= c.bribeCost;
        if (Math.random() < 0.74) {
          sidAudio.cash();
          p.wanted = Math.max(0, p.wanted - 35);
          p.points += 80;
          c.resolved = true;
          c.resultText = 'Richter zwinkert: „Verfahren eingestellt!“ (-35% Fahndung, +80 Pkt.)';
        } else {
          sidAudio.jailDoor();
          p.jailTurns = c.baseSentence + 2;
          p.movesLeft = 0;
          p.x = LOCATIONS.police.x;
          p.y = LOCATIONS.police.y;
          c.resolved = true;
          c.resultText = `AUFGEFLOGEN! ${p.jailTurns} Monate Haft!`;
        }
      } else {
        p.jailTurns = c.baseSentence;
        p.movesLeft = 0;
        p.wanted = Math.max(0, p.wanted - 30);
        p.x = LOCATIONS.police.x;
        p.y = LOCATIONS.police.y;
        c.resolved = true;
        c.resultText = `Urteil: ${c.baseSentence} Monat(e) im Staatsgefängnis Joliet.`;
      }

      let next: GameState = {
        ...prev,
        players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
        activeCourt: c,
      };
      next = addLog(next, `GERICHT (${p.name}): ${c.resultText}`, p.jailTurns > 0 ? 'bad' : 'good');
      return next;
    });
  };

  // --- Diplomatie-Aktionen im BOSSES-Tab ---
  const handleDiplomacy = (rivalId: number, action: 'truce' | 'sabotage' | 'duel') => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = { ...prev.players[prev.currentPlayerIndex] };
      const rivalIdx = prev.players.findIndex((x) => x.id === rivalId);
      if (rivalIdx < 0 || p.isAI) return prev;
      const rival = { ...prev.players[rivalIdx] };

      if (action === 'truce') {
        const cost = 450;
        if (p.cash < cost) {
          sidAudio.error();
          return addLog(prev, `Nicht genug Cash für Waffenstillstand (${formatMoney(cost)}).`, 'warn');
        }
        sidAudio.cash();
        p.cash -= cost;
        const next: GameState = {
          ...prev,
          players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
          relations: setRelation(prev.relations, p.id, rival.id, {
            status: 'truce',
            truceTurns: 4,
            tension: 0,
          }),
        };
        return addLog(next, `Waffenstillstand mit ${rival.name} für 4 Runden ($450)!`, 'good');
      }

      if (action === 'sabotage') {
        const cost = 500;
        if (p.cash < cost) {
          sidAudio.error();
          return addLog(prev, `Nicht genug Cash für Sabotage (${formatMoney(cost)}).`, 'warn');
        }
        p.cash -= cost;
        p.wanted = Math.min(100, p.wanted + 8);
        if (Math.random() < 0.72) {
          sidAudio.explosion();
          rival.cash = Math.max(0, rival.cash - randInt(350, 800));
          rival.points = Math.max(0, rival.points - 120);
          p.points += 95;
          const next: GameState = {
            ...prev,
            players: prev.players.map((pl, i) =>
              i === prev.currentPlayerIndex ? p : i === rivalIdx ? rival : pl
            ),
            relations: setRelation(prev.relations, p.id, rival.id, {
              status: 'war',
              truceTurns: 0,
              tension: 100,
            }),
          };
          return addLog(next, `Sabotage gegen ${rival.name} geglückt! Lager in Flammen (+95 Pkt.).`, 'good');
        }
        sidAudio.error();
        const next: GameState = {
          ...prev,
          players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
          relations: setRelation(prev.relations, p.id, rival.id, {
            status: 'war',
            truceTurns: 0,
            tension: 95,
          }),
        };
        return addLog(next, `Sabotage gegen ${rival.name} aufgeflogen! Blutfehde!`, 'bad');
      }

      // Direktes Duell
      sidAudio.siren();
      return {
        ...prev,
        activeCombat: {
          enemy: {
            name: `${rival.name} & Crew`,
            type: 'rival',
            hp: 70 + Math.min(100, rival.gangPower + getRank(rival.points).level * 10),
            maxHp: 70 + Math.min(100, rival.gangPower + getRank(rival.points).level * 10),
            power: 18 + Math.min(42, Math.round(rival.gangPower * 0.55)),
            count: 3,
            rivalPlayerId: rival.id,
            rewardCash: Math.min(1800, Math.max(350, Math.round(rival.cash * 0.35))),
            rewardPoints: 340,
            wantedGain: 16,
            onWinAction: 'rival_duel',
          },
          playerCover: false,
          round: 1,
          log: [`Bandenduell gegen ${rival.name}!`],
          finished: false,
        },
      };
    });
  };

  // --- Gefängnisausbruch (öffnet Joliet Breakout Minispiel mit optionaler Auto-Wertung) ---
  const handleJailBreak = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      if (p.jailTurns <= 0) return prev;
      sidAudio.keyClick();
      return {
        ...prev,
        activeBreakout: { jailTurns: p.jailTurns },
      };
    });
  };

  const activePlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const currentTileLoc =
    activePlayer ? CHICAGO_GRID[activePlayer.y][activePlayer.x].locationId ?? null : null;
  const activeRank = activePlayer ? getRank(activePlayer.points) : null;
  const nextRank = activePlayer ? getNextRank(activePlayer.points) : null;
  const activeCar = activePlayer ? getCar(activePlayer.carId) : null;
  const activeWeapon = activePlayer ? getWeapon(activePlayer.weaponId) : null;
  const escInfo = gameState ? ESCALATION_LABELS[gameState.escalation] : ESCALATION_LABELS[1];

  const turfDefender =
    gameState?.activeTurfAttack
      ? gameState.players.find(
          (pl) => pl.id === gameState.territories[gameState.activeTurfAttack!.locationId]?.ownerId
        ) ?? activePlayer
      : null;

  return (
    <div className="min-h-[100dvh] bg-[#0A0A0A] text-zinc-100 flex flex-col">
      {/* 1-Zeilen Top Bar (36px): Titel links, Aktionen + Settings-Popover + Diskette rechts */}
      <header className="relative z-40 w-full h-9 border-b border-zinc-800 bg-[#0A0A0A]">
        <div className="max-w-[1440px] h-full mx-auto px-2 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0 leading-none">
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                setShowSettingsMenu(false);
                setGameState(null);
                setBooted(true);
              }}
              className="font-c64 text-[10px] sm:text-xs text-[#EDF171] hover:text-white whitespace-nowrap shrink-0 cursor-pointer leading-none py-1"
            >
              MAFIA 1986
            </button>
            <span
              title={`Letzter Build: ${BUILD_DATE}`}
              className="font-term text-[10px] text-zinc-500 whitespace-nowrap tabular-nums leading-none truncate"
            >
              v{APP_VERSION}
              <span className="hidden xl:inline"> · Build {BUILD_DATE}</span>
            </span>
          </div>

          <nav
            aria-label="Hauptmenü"
            className="flex items-center flex-nowrap gap-1 shrink-0"
          >
            {gameState && gameState.phase === 'PLAYING' && activePlayer && !activePlayer.isAI && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    setShowSettingsMenu(false);
                    setShowCampaign(true);
                  }}
                  aria-label="Kampagne"
                  title="Story-Kampagne & Kapitel-Bosse"
                  className="h-7 w-7 lg:w-auto lg:px-2 text-xs leading-none font-term text-[#EDF171] hover:text-white bg-zinc-950 border border-zinc-800 hover:border-[#EDF171] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 text-[#EDF171] shrink-0" />
                  <span className="hidden lg:inline">Kampagne</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sidAudio.keyClick();
                    setShowSettingsMenu(false);
                    setShowEmpire(true);
                  }}
                  aria-label="Imperium"
                  title="Imperium, Ausbaustufen & Lieferketten"
                  className="h-7 w-7 lg:w-auto lg:px-2 text-xs leading-none font-term text-[#A9FF9F] hover:text-white bg-zinc-950 border border-zinc-800 hover:border-[#A9FF9F] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#A9FF9F] shrink-0" />
                  <span className="hidden lg:inline">Imperium</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                setShowSettingsMenu(false);
                setShowHallOfFame(true);
              }}
              aria-label="Ruhm"
              title="Hall of Fame & Trophäen"
              className="h-7 w-7 lg:w-auto lg:px-2 text-xs leading-none font-term text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-[#EDF171] flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#EDF171] shrink-0" />
              <span className="hidden lg:inline">Ruhm</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                setShowSettingsMenu(false);
                setDiskMode('manual');
              }}
              aria-label="Anleitung"
              title="Spielanleitung"
              className="h-7 w-7 xl:w-auto xl:px-2 text-xs leading-none font-term text-zinc-300 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-zinc-600 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="hidden xl:inline">Anleitung</span>
            </button>

            {/* Einstellungen-Popover: SFX, SID-Musik, CRT Scanlines */}
            <div ref={settingsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  sidAudio.keyClick();
                  setShowSettingsMenu((v) => !v);
                }}
                aria-label="Einstellungen"
                aria-haspopup="menu"
                aria-expanded={showSettingsMenu}
                title="Einstellungen (SFX, Musik, CRT)"
                className={`h-7 w-7 text-xs leading-none font-term bg-zinc-950 border flex items-center justify-center cursor-pointer transition-colors ${
                  showSettingsMenu
                    ? 'border-[#75CEC8] text-[#75CEC8] bg-zinc-900'
                    : 'border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600'
                }`}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" />
              </button>

              {showSettingsMenu && (
                <div
                  role="menu"
                  aria-label="Audio- und Bild-Einstellungen"
                  className="absolute right-0 top-full mt-1.5 z-50 w-64 bg-[#111115] border border-zinc-700 shadow-2xl p-2 flex flex-col gap-1.5"
                >
                  <div className="px-1.5 pb-1.5 border-b border-zinc-800 flex flex-col gap-0.5">
                    <div className="font-c64 text-[9px] text-zinc-400 tracking-wider">
                      AUDIO &amp; BILD
                    </div>
                    <div className="font-term text-[11px] text-[#EDF171] truncate">
                      {classicAudioOn ? (
                        <>
                          ♪ Klassik-Theme{' '}
                          <span className="text-zinc-500">· Mafia 1.0</span>
                        </>
                      ) : (
                        <>
                          ♪ {activeTrack.title}{' '}
                          <span className="text-zinc-500">· {activeTrack.mood}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Klassik-Audio (Mafia 1.0 Original-Musik & SFX, standardmäßig AUS) */}
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={classicAudioOn}
                    onClick={toggleClassicAudio}
                    className="min-h-[40px] w-full px-2 py-1.5 flex items-center justify-between gap-2 text-left font-term text-xs bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Radio
                        className={`w-4 h-4 shrink-0 ${
                          classicAudioOn ? 'text-[#EDF171]' : 'text-zinc-500'
                        }`}
                      />
                      <span className="flex flex-col leading-tight">
                        <span className="text-zinc-200">Klassik-Audio (v1.0)</span>
                        <span className="text-[10px] text-zinc-500">
                          Original-Musik &amp; SFX
                        </span>
                      </span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${
                        classicAudioOn
                          ? 'text-[#EDF171] border-[#EDF171]/40 bg-[#EDF171]/10'
                          : 'text-zinc-500 border-zinc-700 bg-zinc-900'
                      }`}
                    >
                      {classicAudioOn ? 'AN' : 'AUS'}
                    </span>
                  </button>

                  {/* SID-Musik (szenenadaptiv bzw. Klassik v1.0) */}
                  <div className="bg-zinc-950/80 border border-zinc-800 p-1.5 flex flex-col gap-1.5">
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={musicOn}
                      onClick={toggleMusic}
                      className="min-h-[40px] w-full px-1.5 py-1 flex items-center justify-between gap-2 text-left font-term text-xs hover:bg-zinc-900 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-zinc-200">
                        <Music
                          className={`w-4 h-4 shrink-0 ${
                            musicOn ? 'text-[#EDF171]' : 'text-zinc-500'
                          }`}
                        />
                        <span>SID-Musik</span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold border ${
                          musicOn
                            ? 'text-[#EDF171] border-[#EDF171]/40 bg-[#EDF171]/10'
                            : 'text-zinc-500 border-zinc-700 bg-zinc-900'
                        }`}
                      >
                        {musicOn ? 'AN' : 'AUS'}
                      </span>
                    </button>
                    <label className="px-1.5 pb-0.5 flex items-center gap-2 font-term text-[11px] text-zinc-400">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(musicVolume * 100)}
                        onChange={(e) => handleMusicVolume(Number(e.target.value) / 100)}
                        aria-label="SID-Musik Lautstärke"
                        className="w-full h-1.5 accent-[#EDF171] cursor-pointer"
                      />
                      <span className="w-8 text-right tabular-nums text-zinc-300">
                        {Math.round(musicVolume * 100)}%
                      </span>
                    </label>
                  </div>

                  {/* Atmosphäre / Umgebungsgeräusche */}
                  <div
                    className={`bg-zinc-950/80 border border-zinc-800 p-1.5 flex flex-col gap-1.5 ${
                      classicAudioOn ? 'opacity-50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={!classicAudioOn && ambientOn}
                      disabled={classicAudioOn}
                      onClick={toggleAmbient}
                      className="min-h-[40px] w-full px-1.5 py-1 flex items-center justify-between gap-2 text-left font-term text-xs hover:bg-zinc-900 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <CloudRain
                          className={`w-4 h-4 shrink-0 ${
                            !classicAudioOn && ambientOn ? 'text-[#75CEC8]' : 'text-zinc-500'
                          }`}
                        />
                        <span className="flex flex-col leading-tight">
                          <span className="text-zinc-200">Atmosphäre</span>
                          <span className="text-[10px] text-zinc-500">
                            {classicAudioOn ? 'Im v1.0-Modus inaktiv' : 'Regen, Kneipe, Hafen'}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${
                          !classicAudioOn && ambientOn
                            ? 'text-[#75CEC8] border-[#75CEC8]/40 bg-[#75CEC8]/10'
                            : 'text-zinc-500 border-zinc-700 bg-zinc-900'
                        }`}
                      >
                        {!classicAudioOn && ambientOn ? 'AN' : 'AUS'}
                      </span>
                    </button>
                    <label className="px-1.5 pb-0.5 flex items-center gap-2 font-term text-[11px] text-zinc-400">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        disabled={classicAudioOn}
                        value={Math.round(ambientVolume * 100)}
                        onChange={(e) => handleAmbientVolume(Number(e.target.value) / 100)}
                        aria-label="Atmosphäre Lautstärke"
                        className="w-full h-1.5 accent-[#75CEC8] disabled:cursor-not-allowed cursor-pointer"
                      />
                      <span className="w-8 text-right tabular-nums text-zinc-300">
                        {Math.round(ambientVolume * 100)}%
                      </span>
                    </label>
                  </div>

                  {/* SFX (8-Bit Effekte) */}
                  <div className="bg-zinc-950/80 border border-zinc-800 p-1.5 flex flex-col gap-1.5">
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={sfxOn}
                      onClick={toggleSfx}
                      className="min-h-[40px] w-full px-1.5 py-1 flex items-center justify-between gap-2 text-left font-term text-xs hover:bg-zinc-900 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-zinc-200">
                        {sfxOn ? (
                          <Volume2 className="w-4 h-4 text-[#A9FF9F] shrink-0" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-zinc-500 shrink-0" />
                        )}
                        <span>SFX (8-Bit Effekte)</span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold border ${
                          sfxOn
                            ? 'text-[#A9FF9F] border-[#A9FF9F]/40 bg-[#A9FF9F]/10'
                            : 'text-zinc-500 border-zinc-700 bg-zinc-900'
                        }`}
                      >
                        {sfxOn ? 'AN' : 'AUS'}
                      </span>
                    </button>
                    <label className="px-1.5 pb-0.5 flex items-center gap-2 font-term text-[11px] text-zinc-400">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(sfxVolume * 100)}
                        onChange={(e) => handleSfxVolume(Number(e.target.value) / 100)}
                        aria-label="SFX Lautstärke"
                        className="w-full h-1.5 accent-[#A9FF9F] cursor-pointer"
                      />
                      <span className="w-8 text-right tabular-nums text-zinc-300">
                        {Math.round(sfxVolume * 100)}%
                      </span>
                    </label>
                  </div>

                  {/* CRT Scanlines */}
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={crtOn}
                    onClick={() => {
                      sidAudio.keyClick();
                      setCrtOn((v) => !v);
                    }}
                    className="min-h-[40px] w-full px-2 py-1.5 flex items-center justify-between gap-2 text-left font-term text-xs bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Monitor
                        className={`w-4 h-4 shrink-0 ${
                          crtOn ? 'text-[#75CEC8]' : 'text-zinc-500'
                        }`}
                      />
                      <span className="flex flex-col leading-tight">
                        <span className="text-zinc-200">CRT Scanlines</span>
                        <span className="text-[10px] text-zinc-500">
                          Röhrenmonitor-Linien
                        </span>
                      </span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${
                        crtOn
                          ? 'text-[#75CEC8] border-[#75CEC8]/40 bg-[#75CEC8]/10'
                          : 'text-zinc-500 border-zinc-700 bg-zinc-900'
                      }`}
                    >
                      {crtOn ? 'AN' : 'AUS'}
                    </span>
                  </button>

                  <div className="px-1.5 pt-1 mt-0.5 border-t border-zinc-800 font-term text-[10px] text-zinc-500 flex items-center justify-between tabular-nums">
                    <span>MAFIA 1986</span>
                    <span>v{APP_VERSION} · {BUILD_DATE}</span>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                setShowSettingsMenu(false);
                refreshSlots();
                setDiskMode('save_load');
              }}
              aria-label="Diskette (Speichern und Laden)"
              title="Diskette — Speichern & Laden"
              className="h-7 w-7 sm:w-auto sm:px-2 bg-zinc-900 hover:bg-[#2E2C9B] border border-zinc-700 text-xs leading-none font-term text-white flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#EDF171] shrink-0" />
              <span className="hidden sm:inline">Diskette</span>
            </button>
          </nav>
        </div>
      </header>

      {/* C64 Monitor-Rahmen */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-2 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:p-4 sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-6 flex flex-col">
        <div className="relative bg-[#141418] border border-zinc-800 p-2 sm:p-3 flex-1 flex flex-col">
          {crtOn && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed sm:absolute inset-0 z-30 crt-scanlines crt-vignette opacity-40"
            />
          )}

          {!booted ? (
            <C64BootScreen onDone={() => setBooted(true)} />
          ) : !gameState ? (
            <TitleScreen
              onStart={handleStartGame}
              onOpenLoad={() => {
                refreshSlots();
                setDiskMode('save_load');
              }}
              onOpenManual={() => setDiskMode('manual')}
              onOpenHallOfFame={() => setShowHallOfFame(true)}
              hasSaves={saveSlots.some(Boolean)}
            />
          ) : gameState.phase === 'GAME_OVER' ? (
            <GameOverScreen state={gameState} onRestart={() => setGameState(null)} />
          ) : (
            <div className="bg-black border-2 border-[#2E2C9B] p-2 sm:p-3 flex flex-col gap-3 flex-1">
              {/* HUD-Leiste */}
              {activePlayer && activeRank && (
                <div className="bg-[#121226] border border-[#706DEB] px-3 py-2 flex flex-col gap-1.5 font-term text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 flex items-center justify-center font-c64 text-[10px] text-black shrink-0"
                        style={{ backgroundColor: activePlayer.color }}
                      >
                        {activePlayer.id + 1}
                      </span>
                      <strong className="text-white truncate">{activePlayer.name}</strong>
                      <span className="text-[#75CEC8]">· {activeRank.title}</span>
                      {activePlayer.isAI && (
                        <span className="text-[#EDF171]">(CPU zieht...)</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs tabular-nums">
                      <span>
                        <strong className="text-[#EDF171]">
                          {formatDate(gameState.year, gameState.month)}
                        </strong>
                        {gameState.endlessMode
                          ? ' · ∞'
                          : gameState.endYear
                          ? `/${gameState.endYear}`
                          : ''}
                      </span>
                      <span>
                        Lage: <strong style={{ color: escInfo.color }}>{escInfo.label}</strong>
                      </span>
                      <span>
                        Bar:{' '}
                        <strong className="text-[#A9FF9F]">{formatMoney(activePlayer.cash)}</strong>
                      </span>
                      <span>
                        Pkt:{' '}
                        <strong className="text-[#EDF171]">
                          {activePlayer.points.toLocaleString('de-DE')}
                        </strong>
                      </span>
                      <span>
                        Züge: <strong className="text-white">{activePlayer.movesLeft} BP</strong>
                      </span>
                    </div>
                  </div>

                  {/* Zeile 2: HP & Fahndung direkt unterhalb von Datum und Lage (kompakt ohne Balken) */}
                  <div className="border-t border-[#2E2C9B] pt-1.5 flex flex-wrap items-center sm:justify-end gap-3 sm:gap-4 text-xs tabular-nums">
                    <span>
                      HP:{' '}
                      <strong
                        className={
                          activePlayer.hp / Math.max(1, activePlayer.maxHp) <= 0.3
                            ? 'text-[#C46C71]'
                            : activePlayer.hp / Math.max(1, activePlayer.maxHp) <= 0.6
                            ? 'text-[#EDF171]'
                            : 'text-[#A9FF9F]'
                        }
                      >
                        {activePlayer.hp}/{activePlayer.maxHp}
                      </strong>
                    </span>
                    <span>
                      Fahndung:{' '}
                      <strong
                        className={
                          activePlayer.wanted >= 60
                            ? 'text-[#C46C71]'
                            : activePlayer.wanted >= 30
                            ? 'text-[#EDF171]'
                            : 'text-[#75CEC8]'
                        }
                      >
                        {activePlayer.wanted}%
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Hauptbereich */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start flex-1">
                <div className="xl:col-span-8 flex flex-col gap-2">
                  <ChicagoMapCanvas
                    state={gameState}
                    onTileClick={movePlayerTo}
                    onInspectLocation={setHoveredLoc}
                  />

                  {/* Infozeile + aktiver Welteffekt + aktive Musik-Szene */}
                  <div className="bg-[#121226] border border-[#4A4A4A] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-term text-xs">
                    <div className="text-[#75CEC8] truncate">
                      {hoveredLoc
                        ? `${LOCATIONS[hoveredLoc].name} — ${LOCATIONS[hoveredLoc].subtitle}`
                        : currentTileLoc
                        ? `Standort: ${LOCATIONS[currentTileLoc].name}`
                        : 'Klicke ein gelbes Feld oder steuere mit Pfeiltasten / WASD.'}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          sidAudio.keyClick();
                          setShowSettingsMenu((v) => !v);
                        }}
                        title="Audio- & Atmosphären-Einstellungen öffnen"
                        className={`text-[11px] hover:underline cursor-pointer whitespace-nowrap ${
                          musicOn || (!classicAudioOn && ambientOn)
                            ? 'text-zinc-400 hover:text-[#EDF171]'
                            : 'text-zinc-600 hover:text-zinc-400'
                        }`}
                      >
                        ♪{' '}
                        {classicAudioOn
                          ? musicOn
                            ? 'Klassik-Theme (v1.0)'
                            : 'Klassik-SFX (v1.0)'
                          : musicOn
                          ? activeTrack.title
                          : ambientOn
                          ? `Atmosphäre (${activeTrack.mood})`
                          : 'Audio aus'}
                      </button>
                      <span className="text-[#EDF171] font-semibold">
                        {gameState.worldEffect.effectBadge}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Touch D-Pad */}
                  {activePlayer && !activePlayer.isAI && (
                    <div className="flex flex-wrap items-center justify-between gap-2 xl:hidden">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => movePlayerTo(activePlayer.x - 1, activePlayer.y)}
                          className="w-11 h-11 bg-[#121226] border border-[#706DEB] flex items-center justify-center active:bg-[#706DEB]"
                          aria-label="Nach links"
                        >
                          <ArrowLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlayerTo(activePlayer.x, activePlayer.y - 1)}
                          className="w-11 h-11 bg-[#121226] border border-[#706DEB] flex items-center justify-center active:bg-[#706DEB]"
                          aria-label="Nach oben"
                        >
                          <ArrowUp className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlayerTo(activePlayer.x, activePlayer.y + 1)}
                          className="w-11 h-11 bg-[#121226] border border-[#706DEB] flex items-center justify-center active:bg-[#706DEB]"
                          aria-label="Nach unten"
                        >
                          <ArrowDown className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePlayerTo(activePlayer.x + 1, activePlayer.y)}
                          className="w-11 h-11 bg-[#121226] border border-[#706DEB] flex items-center justify-center active:bg-[#706DEB]"
                          aria-label="Nach rechts"
                        >
                          <ArrowRight className="w-5 h-5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 flex-1 justify-end">
                        {currentTileLoc && (
                          <button
                            type="button"
                            onClick={() => {
                              sidAudio.enterBuilding();
                              setGameState((p) =>
                                p ? { ...p, activeLocation: currentTileLoc } : p
                              );
                            }}
                            className="min-h-[44px] px-3 bg-[#75CEC8] text-black font-term text-xs font-bold border border-white"
                          >
                            BETRETEN
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            sidAudio.keyClick();
                            endTurn();
                          }}
                          className="min-h-[44px] px-4 bg-[#EDF171] text-black font-c64 text-[10px] border border-white"
                        >
                          ZUG ENDE
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Rechtes C64-Terminal (4 Tabs) */}
                <aside className="xl:col-span-4 bg-[#10101E] border-2 border-[#706DEB] flex flex-col font-term">
                  <div className="grid grid-cols-4 border-b border-[#706DEB] text-[11px] font-bold">
                    {[
                      { id: 'status', label: 'STATUS' },
                      { id: 'jobs', label: 'JOBS' },
                      { id: 'ranks', label: 'BOSSES' },
                      { id: 'log', label: 'LOG' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          sidAudio.keyClick();
                          setSideTab(t.id as typeof sideTab);
                        }}
                        className={`min-h-[42px] cursor-pointer transition-colors ${
                          sideTab === t.id
                            ? 'bg-[#2E2C9B] text-[#EDF171]'
                            : 'bg-black text-[#B2B2B2] hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* TAB: STATUS */}
                  {activePlayer && activeRank && sideTab === 'status' && (
                    <div className="p-3.5 flex flex-col gap-3 text-xs">
                      {!activePlayer.isAI && (
                        <div className="flex flex-col gap-2">
                          {activePlayer.jailTurns > 0 ? (
                            <div className="bg-[#3D171A] border border-[#C46C71] p-2.5 flex flex-col gap-2">
                              <div className="text-[#C46C71] font-bold">
                                IM GEFÄNGNIS (noch {activePlayer.jailTurns} Mon.)
                              </div>
                              <button
                                type="button"
                                onClick={handleJailBreak}
                                className="min-h-[42px] bg-[#8E5029] hover:bg-[#EDF171] hover:text-black text-white font-bold border border-[#EDF171] cursor-pointer"
                              >
                                AUSBRUCH WAGEN (42%)
                              </button>
                            </div>
                          ) : currentTileLoc ? (
                            <button
                              type="button"
                              onClick={() => {
                                sidAudio.enterBuilding();
                                setGameState((p) =>
                                  p ? { ...p, activeLocation: currentTileLoc } : p
                                );
                              }}
                              className="w-full min-h-[44px] bg-[#75CEC8] hover:bg-white text-black font-c64 text-[10px] border-2 border-white cursor-pointer"
                            >
                              {LOCATIONS[currentTileLoc].shortName} BETRETEN (ENTER)
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => {
                              sidAudio.keyClick();
                              endTurn();
                            }}
                            className="w-full min-h-[46px] bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border-2 border-white cursor-pointer"
                          >
                            RUNDE BEENDEN (SPACE)
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-black border border-[#4A4A4A] p-2">
                          <div className="flex justify-between mb-1">
                            <span className="text-[#B2B2B2]">HP</span>
                            <strong className={activePlayer.hp < 40 ? 'text-[#C46C71]' : 'text-[#A9FF9F]'}>
                              {activePlayer.hp}/{activePlayer.maxHp}
                            </strong>
                          </div>
                          <div className="h-2 bg-[#2B2B2B]">
                            <div
                              className="h-full bg-[#56AC4D]"
                              style={{ width: `${Math.round((activePlayer.hp / activePlayer.maxHp) * 100)}%` }}
                            />
                          </div>
                        </div>
                        <div className="bg-black border border-[#4A4A4A] p-2">
                          <div className="flex justify-between mb-1">
                            <span className="text-[#B2B2B2]">FAHNDUNG</span>
                            <strong className={activePlayer.wanted >= 50 ? 'text-[#C46C71]' : 'text-[#EDF171]'}>
                              {activePlayer.wanted}%
                            </strong>
                          </div>
                          <div className="h-2 bg-[#2B2B2B]">
                            <div
                              className="h-full bg-[#C46C71]"
                              style={{ width: `${activePlayer.wanted}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="text-[#75CEC8] font-bold mb-0.5">FINANZEN</div>
                        <StatLine label="Bargeld" value={formatMoney(activePlayer.cash)} color="text-[#A9FF9F]" />
                        {activePlayer.fakeCash > 0 && (
                          <StatLine label="Blüten" value={formatMoney(activePlayer.fakeCash)} color="text-[#C46C71]" />
                        )}
                        <StatLine label="Bank (+2,5%)" value={formatMoney(activePlayer.bankBalance)} />
                        <StatLine label="Kredit-Anlage (+8%)" value={formatMoney(activePlayer.loanInvestment)} color="text-[#EDF171]" />
                        {activePlayer.loanAmount > 0 && (
                          <StatLine
                            label={`Schulden (${activePlayer.loanRoundsLeft} Rnd.!)`}
                            value={`-${formatMoney(activePlayer.loanAmount)}`}
                            color="text-[#C46C71]"
                          />
                        )}
                      </div>

                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="text-[#75CEC8] font-bold mb-0.5">CREW &amp; FRACHT</div>
                        <StatLine label="Waffe" value={activeWeapon?.name ?? 'Fäuste'} />
                        <StatLine
                          label="Wagen"
                          value={activeCar ? `${activeCar.name} (${activePlayer.carCondition}%)` : 'Zu Fuß'}
                        />
                        <StatLine
                          label="Bande / ATK"
                          value={`${activePlayer.gangCount} Mann · ${getCombatPower(activePlayer)} ATK`}
                          color="text-[#EDF171]"
                        />
                        <StatLine
                          label="Spezialisten"
                          value={
                            activePlayer.specialists.length > 0
                              ? activePlayer.specialists
                                  .map((id) => SPECIALISTS.find((s) => s.id === id)?.name ?? id)
                                  .join(', ')
                              : 'Keine (Blauer Engel)'
                          }
                          color={activePlayer.specialists.length > 0 ? 'text-[#75CEC8]' : 'text-[#7B7B7B]'}
                        />
                        <StatLine
                          label="Schmuggel-Fracht"
                          value={`${getTotalGoods(activePlayer)} / ${getMaxCargo(activePlayer)}`}
                        />
                      </div>

                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="flex justify-between">
                          <span className="text-[#75CEC8] font-bold">SIEG-CHECKLISTE</span>
                          {nextRank && (
                            <span className="text-[#7B7B7B]">Nächster: {nextRank.minPoints}</span>
                          )}
                        </div>
                        <div className={activeRank.level >= 9 ? 'text-[#A9FF9F]' : 'text-[#B2B2B2]'}>
                          [{activeRank.level >= 9 ? 'X' : ' '}] Chef d. Unterwelt ({activePlayer.points}/8.500)
                        </div>
                        <div className={activePlayer.robbedArmoredCar ? 'text-[#A9FF9F]' : 'text-[#B2B2B2]'}>
                          [{activePlayer.robbedArmoredCar ? 'X' : ' '}] Geldtransporter geknackt
                        </div>
                        <div className={activePlayer.eliminatedMayor ? 'text-[#A9FF9F]' : 'text-[#B2B2B2]'}>
                          [{activePlayer.eliminatedMayor ? 'X' : ' '}] Bürgermeister ausgeschaltet
                        </div>
                      </div>

                      {gameState.logs[0] && (
                        <div className="bg-[#191930] border border-[#2E2C9B] p-2 text-[11px] text-[#EDF171]">
                          <span className="text-[#75CEC8]">{gameState.logs[0].date}: </span>
                          {gameState.logs[0].text}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: JOBS (Bar-Aufträge + Kontrakte + Schwarzmarkt-Ticker) */}
                  {activePlayer && sideTab === 'jobs' && (
                    <div className="p-3.5 flex flex-col gap-3 text-xs">
                      {/* Bar-Aufträge (abholbar im Blauen Engel / Hafen-Destille) */}
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="text-[#EDF171] font-bold">
                            BAR-AUFTRÄGE ({activePlayer.activeBarJobs?.length ?? 0}/
                            {MAX_ACTIVE_BAR_JOBS})
                          </span>
                          <span
                            className="text-[10px] font-semibold"
                            style={{
                              color: getBarTrustTier(activePlayer.barTrust ?? 0).color,
                            }}
                          >
                            {getBarTrustTier(activePlayer.barTrust ?? 0).label}
                          </span>
                        </div>
                        {(activePlayer.activeBarJobs?.length ?? 0) === 0 ? (
                          <div className="bg-black border border-[#4A4A4A] p-2.5 text-[11px] text-[#B2B2B2]">
                            Hole dir Aufträge im{' '}
                            <strong className="text-[#EDF171]">Blauen Engel</strong> oder in der{' '}
                            <strong className="text-[#EDF171]">Hafen-Destille</strong> ab! (
                            {gameState.barJobBoard?.length ?? 0} Angebote aktiv)
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            {(activePlayer.activeBarJobs ?? []).map((bj) => {
                              const isReturn = bj.status === 'return_to_bar';
                              const targetLoc = isReturn
                                ? LOCATIONS[bj.pickupBar].shortName
                                : LOCATIONS[bj.stages[bj.stageIndex].locationId].shortName;
                              const cashShow = isReturn
                                ? Math.round((bj.rewardCash * BAR_RETURN_BONUS_MULT) / 10) * 10
                                : bj.rewardCash;
                              return (
                                <div
                                  key={bj.uid}
                                  className={`bg-black border p-2 ${
                                    isReturn ? 'border-[#A9FF9F]' : 'border-[#EDF171]'
                                  }`}
                                >
                                  <div className="flex justify-between gap-2">
                                    <strong
                                      className={
                                        isReturn ? 'text-[#A9FF9F]' : 'text-[#EDF171]'
                                      }
                                    >
                                      {isReturn ? '✓ ' : '! '}
                                      {bj.title}
                                    </strong>
                                    <span className="text-[#75CEC8] shrink-0">
                                      {bj.turnsLeft} Rd.
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-[11px] mt-1">
                                    <span className="text-white truncate">
                                      {isReturn
                                        ? `Zurück: ${targetLoc} (+25%)`
                                        : `Ziel: ${targetLoc} (${bj.stageIndex + 1}/${bj.stages.length})`}
                                    </span>
                                    <span className="text-[#A9FF9F] shrink-0">
                                      {formatMoney(cashShow)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-[#2E2C9B] pt-3">
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="text-[#75CEC8] font-bold">LAUFENDE KONTRAKTE</span>
                          <span className="text-[#7B7B7B]">
                            Erledigt: {activePlayer.contractsCompleted}
                          </span>
                        </div>
                        <div className="flex flex-col gap-2">
                          {activePlayer.contracts.map((c) => {
                            const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
                            return (
                              <div key={c.id} className="bg-black border border-[#706DEB] p-2.5">
                                <div className="flex justify-between gap-2">
                                  <strong className="text-white">{c.title}</strong>
                                  <span className="text-[#75CEC8] shrink-0">{c.roundsLeft} Rnd.</span>
                                </div>
                                <div className="h-2 bg-[#2B2B2B] my-1.5">
                                  <div className="h-full bg-[#EDF171]" style={{ width: `${pct}%` }} />
                                </div>
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-[#B2B2B2]">
                                    Stand: {c.progress}/{c.target}
                                  </span>
                                  <span className="text-[#A9FF9F]">
                                    +{formatMoney(c.rewardCash)} · +{c.rewardPoints} Pkt.
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="border-t border-[#2E2C9B] pt-3">
                        <div className="text-[#75CEC8] font-bold mb-1.5">
                          SCHWARZMARKT-TICKER ({gameState.worldEffect.effectBadge})
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {GOOD_IDS.map((id) => {
                            const def = GOODS[id];
                            const q = gameState.market.goods[id];
                            const owned = activePlayer.goods?.[id] ?? 0;
                            return (
                              <div
                                key={id}
                                className="bg-black border border-[#4A4A4A] px-2.5 py-2 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <div className="font-bold text-white">
                                    {def.shortName}{' '}
                                    {owned > 0 && (
                                      <span className="text-[#EDF171]">[{owned}]</span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-[#B2B2B2]">
                                    {def.buyAt.map((l) => LOCATIONS[l].shortName).join('/')} →{' '}
                                    {def.sellAt.map((l) => LOCATIONS[l].shortName).join('/')}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[#A9FF9F]">
                                    {formatMoney(q.buy)} → {formatMoney(q.sell)}
                                  </div>
                                  <div className="text-[10px] text-[#EDF171]">
                                    {q.trend === 'boom'
                                      ? 'BOOM ↑↑'
                                      : q.trend === 'low'
                                      ? 'TIEF ↓↓'
                                      : q.trend === 'up'
                                      ? 'STEIGEND ↑'
                                      : q.trend === 'down'
                                      ? 'FALLEND ↓'
                                      : 'STABIL —'}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: BOSSES (mit Diplomatie & Bandenkrieg!) */}
                  {activePlayer && sideTab === 'ranks' && (
                    <div className="p-3 flex flex-col gap-2 text-xs">
                      {[...gameState.players]
                        .sort((a, b) => b.points - a.points)
                        .map((p, idx) => {
                          const terrCount = Object.values(gameState.territories).filter(
                            (t) => t?.ownerId === p.id
                          ).length;
                          const isSelf = p.id === activePlayer.id;
                          const rel = !isSelf
                            ? getRelation(gameState.relations, activePlayer.id, p.id)
                            : null;
                          const relLabel =
                            rel?.status === 'war'
                              ? 'BLUTFEHDE'
                              : rel?.status === 'truce'
                              ? `FRIEDE (${rel.truceTurns}R)`
                              : rel?.status === 'tense'
                              ? 'GESPANNT'
                              : 'NEUTRAL';
                          return (
                            <div
                              key={p.id}
                              className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-bold truncate" style={{ color: p.color }}>
                                    {idx + 1}. {p.name} {p.isAI ? '(CPU)' : ''}
                                  </div>
                                  <div className="text-[11px] text-[#B2B2B2]">
                                    {getRank(p.points).title} · Gebiete: {terrCount} · Bande: {p.gangCount}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[#EDF171] font-bold">{p.points} Pkt.</div>
                                  {rel && (
                                    <div
                                      className={`text-[10px] font-bold ${
                                        rel.status === 'war'
                                          ? 'text-[#C46C71]'
                                          : rel.status === 'truce'
                                          ? 'text-[#A9FF9F]'
                                          : 'text-[#75CEC8]'
                                      }`}
                                    >
                                      {relLabel}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {!isSelf && !activePlayer.isAI && p.alive && (
                                <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[#252535]">
                                  <button
                                    type="button"
                                    disabled={rel?.status === 'truce'}
                                    onClick={() => handleDiplomacy(p.id, 'truce')}
                                    className="min-h-[34px] text-[10px] font-bold bg-[#193A18] hover:bg-[#56AC4D] hover:text-black text-[#A9FF9F] border border-[#56AC4D] disabled:opacity-40 cursor-pointer"
                                  >
                                    FRIEDE $450
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDiplomacy(p.id, 'sabotage')}
                                    className="min-h-[34px] text-[10px] font-bold bg-[#362010] hover:bg-[#EDF171] hover:text-black text-[#EDF171] border border-[#8E5029] cursor-pointer"
                                  >
                                    SABOT. $500
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDiplomacy(p.id, 'duel')}
                                    className="min-h-[34px] text-[10px] font-bold bg-[#3D171A] hover:bg-[#C46C71] hover:text-black text-[#C46C71] border border-[#C46C71] cursor-pointer"
                                  >
                                    DUELL!
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {/* TAB: LOG */}
                  {sideTab === 'log' && (
                    <div className="p-3 max-h-[460px] overflow-y-auto flex flex-col gap-2 text-xs">
                      {gameState.logs.map((entry) => (
                        <div
                          key={entry.id}
                          className="border-b border-[#252538] pb-1.5 leading-snug"
                        >
                          <span className="text-[#7B7B7B] mr-1.5">[{entry.date}]</span>
                          <span
                            className={
                              entry.tone === 'good'
                                ? 'text-[#A9FF9F]'
                                : entry.tone === 'bad'
                                ? 'text-[#C46C71]'
                                : entry.tone === 'warn'
                                ? 'text-[#EDF171]'
                                : entry.tone === 'news'
                                ? 'text-[#75CEC8]'
                                : 'text-[#D4D4D8]'
                            }
                          >
                            {entry.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* === MODALS === */}
      {gameState && gameState.activeLocation && (
        <LocationModal
          state={gameState}
          locationId={gameState.activeLocation}
          onClose={() => setGameState((p) => (p ? { ...p, activeLocation: null } : p))}
          onUpdatePlayer={handleUpdatePlayer}
          onStartCombat={startCombat}
          onStartHeistPlan={startHeistPlan}
          onStartPress={(cost, baseFake) =>
            setGameState((p) =>
              p ? { ...p, activeLocation: null, activePress: { cost, baseFake } } : p
            )
          }
          onStartBoat={(depositCost) =>
            setGameState((p) =>
              p ? { ...p, activeLocation: null, activeBoat: { depositCost } } : p
            )
          }
          onStartSniper={(rewardCash, rewardPoints, fallbackEnemy) =>
            setGameState((p) =>
              p
                ? {
                    ...p,
                    activeLocation: null,
                    activeSniper: { rewardCash, rewardPoints, fallbackEnemy },
                  }
                : p
            )
          }
          onStartPubJob={() => {
            const allKinds: readonly PubJobKind[] = ['pour', 'password', 'count'];
            setGameState((p) => {
              if (!p || p.pubJobDoneThisTurn) return p;
              const { picked, nextBag } = drawFromShuffleBag(
                allKinds,
                p.pubJobBag,
                p.lastPubJobKind
              );
              return {
                ...p,
                activeLocation: null,
                activePubJob: { kind: picked },
                pubJobBag: nextBag,
                lastPubJobKind: picked,
              };
            });
          }}
          onStartShaftHeist={(heist) =>
            setGameState((p) => (p ? { ...p, activeLocation: null, activeShaftHeist: heist } : p))
          }
          onOpenBarBoard={(barId) => {
            setGameState((p) => (p ? { ...p, activeLocation: null } : p));
            setBarBoardLoc(barId);
          }}
          onOpenCasino={() =>
            setGameState((p) => (p ? { ...p, activeLocation: null, activeCasino: true } : p))
          }
          onTriggerArrest={triggerArrest}
        />
      )}

      {gameState && gameState.activePress && activePlayer && !gameState.activePress.difficulty && (
        <TaskDifficultyModal
          title="Blüten-Presse 1930"
          subtitle="Halte Tinte, Hitze & Platte über 3 Bögen in der Zielzone."
          rewardPreview={`100%-Basis: ${formatMoney(gameState.activePress.baseFake)} Falschgeld (Einsatz: ${formatMoney(gameState.activePress.cost)})`}
          onCancel={() => setGameState((p) => (p ? { ...p, activePress: null } : p))}
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activePress ? { ...p, activePress: { ...p.activePress, difficulty } } : p
            )
          }
        />
      )}

      {gameState && gameState.activePress && gameState.activePress.difficulty && activePlayer && (
        <PressModal
          press={gameState.activePress}
          hasAccountant={hasSpecialist(activePlayer, 'accountant')}
          onCancel={() => setGameState((p) => (p ? { ...p, activePress: null } : p))}
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev || !prev.activePress) return prev;
              const pr = prev.activePress;
              const p = { ...prev.players[prev.currentPlayerIndex] };
              const totalFake = p.fakeCash + res.fakeEarned;
              const weightedQuality =
                totalFake > 0
                  ? Math.round(
                      (p.fakeCash * (p.fakeCashQuality ?? 72) + res.fakeEarned * res.quality) /
                        totalFake
                    )
                  : res.quality;
              p.cash = Math.max(0, p.cash - pr.cost);
              p.fakeCash = totalFake;
              p.fakeCashQuality = Math.max(50, Math.min(95, weightedQuality));
              p.wanted = Math.min(100, p.wanted + 8);
              const rawPts = res.grade === 'A' ? 75 : res.grade === 'B' ? 55 : 35;
              p.points += scaleReward(rawPts, pr.difficulty ?? 'hard');
              if (res.grade === 'A' || res.grade === 'B') {
                p.campaignStats = {
                  ...p.campaignStats,
                  pressGradeBPlus: (p.campaignStats?.pressGradeBPlus ?? 0) + 1,
                };
              }
              const next: GameState = {
                ...prev,
                activePress: null,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              return addLog(
                next,
                `BLÜTEN-PRESSE (Note ${res.grade}): ${p.name} druckt ${formatMoney(res.fakeEarned)} Falschgeld (Qualität ${p.fakeCashQuality}%).`,
                res.grade === 'D' ? 'warn' : 'good'
              );
            });
            if (res.grade === 'A') tryUnlockTrophy('master_printer');
          }}
        />
      )}

      {gameState && gameState.activeBoat && activePlayer && !gameState.activeBoat.difficulty && (
        <TaskDifficultyModal
          title="Lake Michigan Schmuggel"
          subtitle="Schleich in 2 Sektoren an Suchscheinwerfern der Küstenwache vorbei."
          rewardPreview={`Boot-Gebühr: ${formatMoney(gameState.activeBoat.depositCost)} · Ertrag (Whisky/Zigarren/Pkt.) skaliert`}
          onCancel={() => setGameState((p) => (p ? { ...p, activeBoat: null } : p))}
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activeBoat ? { ...p, activeBoat: { ...p.activeBoat, difficulty } } : p
            )
          }
        />
      )}

      {gameState && gameState.activeBoat && gameState.activeBoat.difficulty && activePlayer && (
        <BoatModal
          boat={gameState.activeBoat}
          hasDriver={hasSpecialist(activePlayer, 'driver')}
          onCancel={() => setGameState((p) => (p ? { ...p, activeBoat: null } : p))}
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev || !prev.activeBoat) return prev;
              const cost = prev.activeBoat.depositCost;
              const p = { ...prev.players[prev.currentPlayerIndex] };
              p.cash = Math.max(0, p.cash - cost);
              if (res.success) {
                const free = Math.max(0, getMaxCargo(p) - getTotalGoods(p));
                const addW = Math.min(res.whiskyWon, free);
                const addC = Math.min(res.cigarsWon, Math.max(0, free - addW));
                p.goods = {
                  ...p.goods,
                  whisky: (p.goods.whisky ?? 0) + addW,
                  cigars: (p.goods.cigars ?? 0) + addC,
                };
                p.booze = p.goods.whisky;
                // Überschuss direkt am Kai pauschal verkaufen
                const overflow = res.whiskyWon - addW + (res.cigarsWon - addC);
                const overflowCash = overflow * 85;
                if (overflowCash > 0) p.cash += overflowCash;
                p.points += res.bonusPoints;
                p.wanted = Math.min(100, p.wanted + 9);
                p.campaignStats = {
                  ...p.campaignStats,
                  boatRunsWon: (p.campaignStats?.boatRunsWon ?? 0) + 1,
                };
                const next: GameState = {
                  ...prev,
                  activeBoat: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? p : pl
                  ),
                };
                return addLog(
                  next,
                  `LAKE MICHIGAN SCHMUGGEL: +${addW} Whisky, +${addC} Zigarren${
                    overflowCash > 0 ? ` (+${formatMoney(overflowCash)} Kai-Verkauf)` : ''
                  }!`,
                  'good'
                );
              }
              p.wanted = Math.min(100, p.wanted + 22);
              p.hp = Math.max(10, p.hp - 10);
              const next: GameState = {
                ...prev,
                activeBoat: null,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              return addLog(
                next,
                `KÜSTENWACHE! ${p.name} verliert die Schmuggel-Ladung (+22 Fahndung).`,
                'bad'
              );
            });
            if (res.success) tryUnlockTrophy('ghost_boat');
          }}
        />
      )}

      {gameState && gameState.activeBreakout && activePlayer && !gameState.activeBreakout.difficulty && (
        <TaskDifficultyModal
          title="Joliet Breakout"
          subtitle="Hol den Schlüssel (K) und entkomme durch den Lüftungsschacht (V)."
          rewardPreview="100%-Ertrag: +160 Pkt. & bis zu $280 Wächter-Kasse"
          onCancel={() => setGameState((p) => (p ? { ...p, activeBreakout: null } : p))}
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activeBreakout
                ? { ...p, activeBreakout: { ...p.activeBreakout, difficulty } }
                : p
            )
          }
        />
      )}

      {gameState && gameState.activeBreakout && gameState.activeBreakout.difficulty && activePlayer && (
        <BreakoutModal
          breakout={gameState.activeBreakout}
          hasSafecracker={hasSpecialist(activePlayer, 'safecracker')}
          onCancel={() => setGameState((p) => (p ? { ...p, activeBreakout: null } : p))}
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev) return prev;
              const p = { ...prev.players[prev.currentPlayerIndex] };
              if (res.escaped) {
                p.jailTurns = 0;
                p.movesLeft = 2;
                p.wanted = Math.min(100, p.wanted + 25);
                const breakPts = scaleReward(160, prev.activeBreakout?.difficulty ?? 'hard');
                p.points += breakPts;
                p.cash += res.bonusCash;
                const next: GameState = {
                  ...prev,
                  activeBreakout: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? p : pl
                  ),
                };
                return addLog(
                  next,
                  `JOLIET BREAKOUT: ${p.name} bricht aus! (+${breakPts} Pkt.${
                    res.bonusCash > 0 ? `, +${formatMoney(res.bonusCash)}` : ''
                  })`,
                  'good'
                );
              }
              p.jailTurns += 1;
              const next: GameState = {
                ...prev,
                activeBreakout: null,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              return addLog(next, `Ausbruch gescheitert! +1 Monat Einzelhaft.`, 'bad');
            });
            if (res.escaped) tryUnlockTrophy('houdini');
          }}
        />
      )}

      {gameState && gameState.activeSniper && activePlayer && !gameState.activeSniper.difficulty && (
        <TaskDifficultyModal
          title="Rathaus-Attentat"
          subtitle="Schalte den Bürgermeister mit dem Scharfschützengewehr aus."
          rewardPreview={`100%-Prämie: ${formatMoney(gameState.activeSniper.rewardCash)} & +${gameState.activeSniper.rewardPoints} Pkt.`}
          onCancel={() => setGameState((p) => (p ? { ...p, activeSniper: null } : p))}
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activeSniper
                ? {
                    ...p,
                    activeSniper: {
                      ...p.activeSniper,
                      difficulty,
                      rewardCash: scaleReward(p.activeSniper.rewardCash, difficulty, 10),
                      rewardPoints: scaleReward(p.activeSniper.rewardPoints, difficulty),
                    },
                  }
                : p
            )
          }
        />
      )}

      {gameState && gameState.activeSniper && gameState.activeSniper.difficulty && activePlayer && (
        <SniperModal
          sniper={gameState.activeSniper}
          hasArmory={activePlayer.upgrades.includes('armory')}
          onCancel={() => setGameState((p) => (p ? { ...p, activeSniper: null } : p))}
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev || !prev.activeSniper) return prev;
              const sn = prev.activeSniper;
              if (res.hitMayor) {
                let p = { ...prev.players[prev.currentPlayerIndex] };
                p.eliminatedMayor = true;
                p.wanted = Math.min(100, p.wanted + 45);
                p.crimesCommitted += 1;
                const c = advanceContracts(p, { type: 'commit_crimes' });
                p = c.player;
                let next: GameState = {
                  ...prev,
                  activeSniper: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? p : pl
                  ),
                };
                next = addLog(
                  next,
                  `RATHAUS-ATTENTAT: ${p.name} schaltet den Bürgermeister per Scharfschützengewehr aus!`,
                  'news'
                );
                const withReward: GameState = {
                  ...next,
                  players: next.players.map((pl, i) =>
                    i === prev.currentPlayerIndex
                      ? { ...pl, cash: pl.cash + sn.rewardCash, points: pl.points + sn.rewardPoints }
                      : pl
                  ),
                };
                const victory = checkVictory(withReward);
                if (victory) {
                  return applyVictoryOrChoice(withReward, victory);
                }
                return {
                  ...next,
                  activeChase: {
                    reason: 'Rathaus-Flucht nach Attentat!',
                    durationSec: 18,
                    speedMult: 1.25,
                    shields: getChaseShields(p),
                    pendingCash: sn.rewardCash,
                    pendingPoints: sn.rewardPoints,
                  },
                };
              }
              return {
                ...prev,
                activeSniper: null,
                activeCombat: {
                  enemy: sn.fallbackEnemy,
                  playerCover: false,
                  round: 1,
                  log: ['Fehlschuss! Die Leibgarde des Bürgermeisters stürmt dein Versteck!'],
                  finished: false,
                },
              };
            });
            if (res.hitMayor) tryUnlockTrophy('sniper_ace');
          }}
        />
      )}

      {gameState && gameState.activeStealth && activePlayer && !gameState.activeStealth.difficulty && (
        <TaskDifficultyModal
          title={`Schleich-Einbruch: ${gameState.activeStealth.title}`}
          subtitle="Weiche Wachen & Kameras aus und erreiche die Tresortür (T)."
          rewardPreview="100%-Extra-Beute: bis zu $350 Handkasse + Stromkasten-Bonus"
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activeStealth
                ? { ...p, activeStealth: { ...p.activeStealth, difficulty } }
                : p
            )
          }
        />
      )}

      {gameState && gameState.activeStealth && gameState.activeStealth.difficulty && activePlayer && (
        <StealthHeistModal
          stealth={gameState.activeStealth}
          hasScanner={activePlayer.upgrades.includes('scanner')}
          hasSafecracker={hasSpecialist(activePlayer, 'safecracker')}
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev || !prev.activeStealth) return prev;
              const st = prev.activeStealth;
              if (res.reachedVault) {
                const safeBonusZone = res.camsDisabled
                  ? hasSpecialist(prev.players[prev.currentPlayerIndex], 'safecracker')
                    ? 12
                    : 8
                  : 0;
                const upgradedSafe = {
                  ...st.nextSafe,
                  zoneWidth: st.nextSafe.zoneWidth + safeBonusZone,
                  speed: res.camsDisabled ? st.nextSafe.speed * 0.85 : st.nextSafe.speed,
                  lootCash: st.nextSafe.lootCash + res.bonusCash,
                };
                return {
                  ...prev,
                  activeStealth: null,
                  activeSafeCrack: upgradedSafe,
                };
              }
              return {
                ...prev,
                activeStealth: null,
                activeCombat: {
                  enemy: st.fallbackEnemy,
                  playerCover: false,
                  round: 1,
                  log: ['ALARM beim Schleich-Einbruch! Die Wachen eröffnen das Feuer!'],
                  finished: false,
                },
              };
            });
          }}
        />
      )}

      {gameState && gameState.activePubJob && activePlayer && !gameState.activePubJob.difficulty && (
        <TaskDifficultyModal
          title={
            gameState.activePubJob.kind === 'pour'
              ? 'Kneipen-Job: Whisky zapfen'
              : gameState.activePubJob.kind === 'password'
              ? 'Kneipen-Job: Türsteher-Code'
              : 'Kneipen-Job: Kassensturz'
          }
          subtitle="Zufällig ohne Wiederholung gezogen (alle 3 Jobs kommen gleich oft dran)."
          rewardPreview="100%-Lohn: bis zu $340 & +70 Pkt. · max. 1× pro Zug"
          onCancel={() =>
            setGameState((p) =>
              p && p.activePubJob
                ? {
                    ...p,
                    activePubJob: null,
                    activeLocation: 'pub_angel',
                    // Zurück nach vorn in den Shuffle-Bag, damit Abbruch kein Spiel überspringt
                    pubJobBag: [p.activePubJob.kind, ...p.pubJobBag],
                  }
                : p
            )
          }
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activePubJob
                ? { ...p, activePubJob: { ...p.activePubJob, difficulty } }
                : p
            )
          }
        />
      )}

      {gameState && gameState.activePubJob && gameState.activePubJob.difficulty && activePlayer && (
        <PubJobModal
          kind={gameState.activePubJob.kind}
          difficulty={gameState.activePubJob.difficulty}
          onCancel={() =>
            setGameState((p) =>
              p && p.activePubJob
                ? {
                    ...p,
                    activePubJob: null,
                    activeLocation: 'pub_angel',
                    pubJobBag: [p.activePubJob.kind, ...p.pubJobBag],
                  }
                : p
            )
          }
          onComplete={(res) => {
            setGameState((prev) => {
              if (!prev) return prev;
              let p = { ...prev.players[prev.currentPlayerIndex] };
              p.cash += res.cashEarned;
              p.points += res.pointsEarned;
              p.wanted = Math.min(100, p.wanted + res.wantedGain);
              if (res.success) {
                p.crimesCommitted += 1;
                p.campaignStats = {
                  ...p.campaignStats,
                  pubJobsDone: (p.campaignStats?.pubJobsDone ?? 0) + 1,
                };
                const c1 = advanceContracts(p, { type: 'earn_cash', amount: res.cashEarned });
                const c2 = advanceContracts(c1.player, { type: 'commit_crimes' });
                if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
                p = c2.player;
              }
              const next: GameState = {
                ...prev,
                activePubJob: null,
                pubJobDoneThisTurn: true,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              return addLog(
                next,
                `KNEIPEN-JOB (${p.name}): ${res.summary}`,
                res.success ? 'good' : 'warn'
              );
            });
            if (res.success) tryUnlockTrophy('pub_worker');
          }}
        />
      )}

      {gameState && gameState.activeHeistPlan && activePlayer && (
        <HeistPlannerModal
          plan={gameState.activeHeistPlan}
          player={activePlayer}
          bribeDiscount={Boolean(gameState.worldEffect?.bribeDiscount)}
          onSelect={handleSelectHeistApproach}
          onCancel={() =>
            setGameState((p) => (p ? { ...p, activeHeistPlan: null } : p))
          }
        />
      )}

      {gameState && gameState.activeSafeCrack && activePlayer && !gameState.activeSafeCrack.difficulty && (
        <TaskDifficultyModal
          title={`Tresor knacken: ${gameState.activeSafeCrack.title}`}
          subtitle="Raste den Zeiger in allen Stufen präzise in der gelben Zone ein."
          rewardPreview={`100%-Beute: ${formatMoney(gameState.activeSafeCrack.lootCash)} & +${gameState.activeSafeCrack.rewardPoints} Pkt.`}
          onSelect={(difficulty) =>
            setGameState((p) => {
              if (!p || !p.activeSafeCrack) return p;
              const m = TASK_DIFFICULTY_META[difficulty];
              const sc = p.activeSafeCrack;
              return {
                ...p,
                activeSafeCrack: {
                  ...sc,
                  difficulty,
                  zoneWidth: Math.round(sc.zoneWidth * m.zoneMult),
                  speed: Number((sc.speed * m.speedMult).toFixed(2)),
                  lootCash: scaleReward(sc.lootCash, difficulty, 10),
                  rewardPoints: scaleReward(sc.rewardPoints, difficulty),
                },
              };
            })
          }
        />
      )}

      {gameState && gameState.activeSafeCrack && gameState.activeSafeCrack.difficulty && activePlayer && (
        <SafeCrackModal
          safe={gameState.activeSafeCrack}
          hasSafecracker={hasSpecialist(activePlayer, 'safecracker')}
          onSuccess={() => {
            setGameState((prev) => {
              if (!prev || !prev.activeSafeCrack) return prev;
              const s = prev.activeSafeCrack;
              let p = { ...prev.players[prev.currentPlayerIndex] };
              p.cash += s.lootCash;
              p.points += s.rewardPoints;
              p.wanted = Math.min(100, p.wanted + s.wantedGain);
              p.crimesCommitted += 1;
              p.campaignStats = {
                ...p.campaignStats,
                majorHeistsWon: (p.campaignStats?.majorHeistsWon ?? 0) + 1,
              };
              const c1 = advanceContracts(p, { type: 'earn_cash', amount: s.lootCash });
              const c2 = advanceContracts(c1.player, { type: 'commit_crimes' });
              if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
              p = c2.player;

              let next: GameState = {
                ...prev,
                activeSafeCrack: null,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              next = addLog(
                next,
                `TRESOR GEKNACKT (${s.title}): ${p.name} erbeutet lautlos ${formatMoney(s.lootCash)} (+${s.rewardPoints} Pkt.)!`,
                'good'
              );
              const victory = checkVictory(next);
              if (victory) {
                return applyVictoryOrChoice(next, victory);
              }
              return next;
            });
          }}
          onAlarm={() => {
            setGameState((prev) => {
              if (!prev || !prev.activeSafeCrack) return prev;
              const fb = prev.activeSafeCrack.fallbackEnemy;
              return {
                ...prev,
                activeSafeCrack: null,
                activeCombat: {
                  enemy: fb,
                  playerCover: false,
                  round: 1,
                  log: ['ALARM! Der Tresor bleibt verriegelt — kämpfe dich frei!'],
                  finished: false,
                },
              };
            });
          }}
        />
      )}

      {gameState && gameState.activeHotwire && activePlayer && !gameState.activeHotwire.difficulty && (
        <TaskDifficultyModal
          title={`Auto kurzschließen: ${gameState.activeHotwire.carName}`}
          subtitle="Merke dir die Kabel-Reihenfolge und starte den Wagen lautlos."
          rewardPreview="100%-Respekt: +120 Pkt. · Leicht = kürzere Sequenz & 3 Versuche"
          onCancel={() => setGameState((p) => (p ? { ...p, activeHotwire: null } : p))}
          onSelect={(difficulty) =>
            setGameState((p) =>
              p && p.activeHotwire
                ? { ...p, activeHotwire: { ...p.activeHotwire, difficulty } }
                : p
            )
          }
        />
      )}

      {gameState && gameState.activeHotwire && gameState.activeHotwire.difficulty && activePlayer && (
        <HotwireModal
          hotwire={gameState.activeHotwire}
          onSuccess={() => {
            setGameState((prev) => {
              if (!prev || !prev.activeHotwire) return prev;
              const hw = prev.activeHotwire;
              const p = prev.players[prev.currentPlayerIndex];
              if (hw.approach === 'bribe') {
                // Mit Bestechung direkt sicher ohne Chase!
                const pts = scaleReward(120, hw.difficulty ?? 'hard');
                const updated: Player = {
                  ...p,
                  carId: hw.carId,
                  carCondition: randInt(72, 95),
                  points: p.points + pts,
                  wanted: Math.min(100, p.wanted + 8),
                  crimesCommitted: p.crimesCommitted + 1,
                };
                const next: GameState = {
                  ...prev,
                  activeHotwire: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? updated : pl
                  ),
                };
                return addLog(next, `${p.name} klaut lautlos einen ${hw.carName}!`, 'good');
              }
              // Sonst kurze Verfolgungsjagd!
              sidAudio.siren();
              return {
                ...prev,
                activeHotwire: null,
                activeChase: {
                  reason: `Flucht im geklauten ${hw.carName}!`,
                  durationSec: 8,
                  speedMult: 0.92,
                  shields: getChaseShields(p),
                  pendingCash: 0,
                  pendingPoints: 145,
                  pendingTag: 'car_theft',
                  stolenCarId: hw.carId,
                },
              };
            });
          }}
          onFail={() => {
            setGameState((prev) => (prev ? { ...prev, activeHotwire: null } : prev));
            triggerArrest("Autodiebstahl bei Mike's Autohaus", 2);
          }}
        />
      )}

      {gameState && gameState.activeChase && activePlayer && !gameState.activeChase.difficulty && (
        <TaskDifficultyModal
          title={`Fluchtjagd: ${gameState.activeChase.reason}`}
          subtitle="Weiche Polizeiwagen & Straßensperren auf 3 Spuren aus."
          rewardPreview={`100%-Beute: ${formatMoney(gameState.activeChase.pendingCash)} & +${gameState.activeChase.pendingPoints} Pkt.`}
          onSelect={(difficulty) =>
            setGameState((p) => {
              if (!p || !p.activeChase) return p;
              const m = TASK_DIFFICULTY_META[difficulty];
              const ch = p.activeChase;
              return {
                ...p,
                activeChase: {
                  ...ch,
                  difficulty,
                  speedMult: Number((ch.speedMult * m.speedMult).toFixed(2)),
                  shields: difficulty === 'easy' ? ch.shields + 1 : ch.shields,
                  pendingCash: scaleReward(ch.pendingCash, difficulty, 10),
                  pendingPoints: scaleReward(ch.pendingPoints, difficulty),
                },
              };
            })
          }
        />
      )}

      {gameState && gameState.activeChase && gameState.activeChase.difficulty && activePlayer && (
        <ChaseModal
          chase={gameState.activeChase}
          playerColor={activePlayer.color}
          hasDriver={hasSpecialist(activePlayer, 'driver')}
          onEscape={() => {
            setGameState((prev) => {
              if (!prev || !prev.activeChase) return prev;
              const ch = prev.activeChase;
              let p = { ...prev.players[prev.currentPlayerIndex] };
              p.cash += ch.pendingCash;
              p.points += ch.pendingPoints;
              p.crimesCommitted += 1;
              if (ch.pendingTag === 'armored') {
                p.robbedArmoredCar = true;
              }
              if (
                ch.pendingTag === 'bank' ||
                ch.pendingTag === 'jeweler' ||
                ch.pendingTag === 'train'
              ) {
                p.campaignStats = {
                  ...p.campaignStats,
                  majorHeistsWon: (p.campaignStats?.majorHeistsWon ?? 0) + 1,
                };
              }
              if (ch.pendingTag === 'car_theft' && ch.stolenCarId) {
                p.carId = ch.stolenCarId;
                p.carCondition = randInt(65, 90);
              }
              const c1 = advanceContracts(p, { type: 'win_shootout' });
              const c2 = advanceContracts(c1.player, { type: 'earn_cash', amount: ch.pendingCash });
              if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
              p = c2.player;

              let next: GameState = {
                ...prev,
                activeChase: null,
                armoredCar:
                  ch.pendingTag === 'armored'
                    ? { x: 0, y: 0, active: false, loot: 0, turnsLeft: 0 }
                    : prev.armoredCar,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? p : pl
                ),
              };
              next = addLog(
                next,
                `ENTKOMMEN! ${p.name} hängt die Polizei ab (${ch.pendingCash > 0 ? `+${formatMoney(ch.pendingCash)}, ` : ''}+${ch.pendingPoints} Pkt.)!`,
                'good'
              );
              const victory = checkVictory(next);
              if (victory) {
                return applyVictoryOrChoice(next, victory);
              }
              return next;
            });
          }}
          onCaught={() => {
            const reason = gameState.activeChase?.reason ?? 'Verfolgungsjagd';
            setGameState((prev) => (prev ? { ...prev, activeChase: null } : prev));
            triggerArrest(reason, 3);
          }}
        />
      )}

      {gameState && gameState.activeCombat && activePlayer && (
        <ShootoutModal
          player={activePlayer}
          combat={gameState.activeCombat}
          onAction={handleCombatAction}
          onFinish={handleFinishCombat}
        />
      )}

      {gameState && gameState.activeCasino && activePlayer && (
        <CasinoModal
          player={activePlayer}
          casinoBonus={Boolean(gameState.worldEffect?.casinoBonus)}
          onCashDelta={(delta, logText, tone) => {
            if (delta > 0 && logText.toUpperCase().includes('POKER')) {
              tryUnlockTrophy('poker_shark');
            }
            handleUpdatePlayer(
              (p) => ({
                ...p,
                cash: Math.max(0, p.cash + delta),
                points: delta > 0 ? p.points + Math.min(80, Math.round(delta / 25)) : p.points,
              }),
              logText,
              tone
            );
          }}
          onClose={() => setGameState((p) => (p ? { ...p, activeCasino: false } : p))}
        />
      )}

      {gameState && gameState.activeCourt && activePlayer && (
        <CourtModal
          player={activePlayer}
          court={gameState.activeCourt}
          onDecision={handleCourtDecision}
          onClose={() => setGameState((p) => (p ? { ...p, activeCourt: null } : p))}
        />
      )}

      {gameState && gameState.activeEvent && activePlayer && (
        <EventModal
          event={gameState.activeEvent}
          player={activePlayer}
          onChoose={(choiceId) =>
            setGameState((prev) => (prev ? resolveRandomEventChoice(prev, choiceId) : prev))
          }
          onClose={() => setGameState((p) => (p ? { ...p, activeEvent: null } : p))}
        />
      )}

      {gameState && gameState.activeTurfAttack && turfDefender && (
        <TurfAttackModal
          attack={gameState.activeTurfAttack}
          defender={turfDefender}
          onDecision={handleTurfAttackDecision}
        />
      )}

      {gameState && gameState.turnSummary && (
        <TurnSummaryOverlay
          summary={gameState.turnSummary}
          onContinue={handleCloseTurnSummary}
        />
      )}

      {diskMode && (
        <DiskModal
          mode={diskMode}
          canSave={Boolean(gameState && gameState.phase === 'PLAYING')}
          slots={saveSlots}
          onSave={(slot) => {
            if (gameState) {
              saveGameToSlot(slot, gameState);
              refreshSlots();
            }
          }}
          onLoad={(slot) => {
            const loaded = loadGameFromSlot(slot);
            if (loaded) {
              setGameState(loaded);
              setBooted(true);
              setDiskMode(null);
            }
          }}
          onDelete={(slot) => {
            deleteSaveSlot(slot);
            refreshSlots();
          }}
          onClose={() => setDiskMode(null)}
        />
      )}

      {showEmpire && gameState && activePlayer && !activePlayer.isAI && (
        <EmpireModal
          state={gameState}
          player={activePlayer}
          onUpgradeBusiness={handleUpgradeBusiness}
          onToggleCamouflage={handleToggleCamouflage}
          onRetireEndless={handleRetireEndless}
          onClose={() => setShowEmpire(false)}
        />
      )}

      {showCampaign && gameState && activePlayer && !activePlayer.isAI && (
        <CampaignModal
          state={gameState}
          player={activePlayer}
          onFightBoss={(chapter) => {
            setShowCampaign(false);
            setPendingBossChapter(chapter);
          }}
          onClose={() => setShowCampaign(false)}
        />
      )}

      {pendingBossChapter && gameState && activePlayer && (
        <TaskDifficultyModal
          title={`Kapitel-${pendingBossChapter.chapter}-Boss: ${pendingBossChapter.bossName}`}
          subtitle={pendingBossChapter.title}
          rewardPreview={`100%-Belohnung: ${formatMoney(pendingBossChapter.rewardCash)} & +${pendingBossChapter.rewardPoints} Pkt.`}
          onCancel={() => setPendingBossChapter(null)}
          onSelect={(difficulty) => {
            const ch = pendingBossChapter;
            setPendingBossChapter(null);
            const statMult = difficulty === 'easy' ? 0.78 : difficulty === 'medium' ? 0.9 : 1;
            const bossHp = Math.round(ch.bossHp * statMult);
            const bossPower = Math.max(10, Math.round(ch.bossPower * statMult));
            const enemy: CombatEnemy = {
              name: ch.bossName,
              type: ch.chapter === 5 ? 'police' : 'rival',
              hp: bossHp,
              maxHp: bossHp,
              power: bossPower,
              count: 1,
              rewardCash: scaleReward(ch.rewardCash, difficulty, 10),
              rewardPoints: scaleReward(ch.rewardPoints, difficulty),
              wantedGain: ch.wantedGain,
              onWinAction: 'campaign_boss',
              campaignChapter: ch.chapter,
            };
            sidAudio.siren();
            setGameState((prev) =>
              prev
                ? {
                    ...prev,
                    activeCombat: {
                      enemy,
                      playerCover: false,
                      round: 1,
                      log: [
                        `KAPITEL ${ch.chapter} FINALE: ${ch.bossName} tritt dir entgegen!`,
                      ],
                      finished: false,
                    },
                  }
                : prev
            );
          }}
        />
      )}

      {showHallOfFame && <HallOfFameModal onClose={() => setShowHallOfFame(false)} />}

      {gameState && gameState.activeShaftHeist && activePlayer && !gameState.activeShaftHeist.difficulty && (
        <TaskDifficultyModal
          title={`Schachtraub: ${gameState.activeShaftHeist.title}`}
          subtitle="Seile dich am Seil ab, greife den Tresorkoffer und entkomme zur Dachluke."
          rewardPreview={`100%-Basis: ${formatMoney(gameState.activeShaftHeist.baseLoot)} (+ Nebenbeute) & +${gameState.activeShaftHeist.rewardPoints} Pkt.`}
          onCancel={() =>
            setGameState((p) => (p ? { ...p, activeShaftHeist: null } : p))
          }
          onSelect={(difficulty) =>
            setGameState((p) => {
              if (!p || !p.activeShaftHeist) return p;
              const sh = p.activeShaftHeist;
              return {
                ...p,
                activeShaftHeist: {
                  ...sh,
                  difficulty,
                  baseLoot: scaleReward(sh.baseLoot, difficulty, 10),
                  rewardPoints: scaleReward(sh.rewardPoints, difficulty),
                },
              };
            })
          }
        />
      )}

      {gameState && gameState.activeShaftHeist && gameState.activeShaftHeist.difficulty && activePlayer && (
        <ShaftHeistModal
          heist={gameState.activeShaftHeist}
          hasSafecracker={hasSpecialist(activePlayer, 'safecracker')}
          hasScanner={activePlayer.upgrades.includes('scanner')}
          onCancel={() =>
            setGameState((p) => (p ? { ...p, activeShaftHeist: null } : p))
          }
          onComplete={(res) => {
            if (res.success && res.hitsTaken === 0 && !res.autoResolved) {
              tryUnlockTrophy('shaft_phantom');
            }
            setGameState((prev) => {
              if (!prev || !prev.activeShaftHeist) return prev;
              const sh = prev.activeShaftHeist;
              let p = { ...prev.players[prev.currentPlayerIndex] };

              if (res.success) {
                if (sh.source === 'bar_job' && sh.barJobUid) {
                  if (res.returnToBar && sh.pickupBar) {
                    p.wanted = Math.min(100, p.wanted + sh.wantedGain);
                    p.activeBarJobs = (p.activeBarJobs ?? []).map((j) =>
                      j.uid === sh.barJobUid
                        ? {
                            ...j,
                            rewardCash: res.totalLoot,
                            rewardPoints: res.pointsEarned,
                            status: 'return_to_bar' as const,
                          }
                        : j
                    );
                    const next: GameState = {
                      ...prev,
                      activeShaftHeist: null,
                      players: prev.players.map((pl, i) =>
                        i === prev.currentPlayerIndex ? p : pl
                      ),
                    };
                    return addLog(
                      next,
                      `SCHACHTRAUB-COUP GELUNGEN! ${p.name} kehrt zu ${LOCATIONS[sh.pickupBar].shortName} zurück (+25% Trinkgeld).`,
                      'good'
                    );
                  }

                  p.cash += res.totalLoot;
                  p.points += res.pointsEarned;
                  p.wanted = Math.min(100, p.wanted + sh.wantedGain);
                  p.crimesCommitted += 1;
                  p.barTrust = (p.barTrust ?? 0) + 1;
                  p.barJobsCompleted = (p.barJobsCompleted ?? 0) + 1;
                  p.activeBarJobs = (p.activeBarJobs ?? []).filter(
                    (j) => j.uid !== sh.barJobUid
                  );
                  const c1 = advanceContracts(p, { type: 'earn_cash', amount: res.totalLoot });
                  const c2 = advanceContracts(c1.player, { type: 'commit_crimes' });
                  if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
                  p = c2.player;

                  let next: GameState = {
                    ...prev,
                    activeShaftHeist: null,
                    players: prev.players.map((pl, i) =>
                      i === prev.currentPlayerIndex ? p : pl
                    ),
                  };
                  next = addLog(
                    next,
                    `SCHACHTRAUB-COUP (${sh.title}): ${p.name} kassiert ${formatMoney(res.totalLoot)} & +${res.pointsEarned} Pkt. (+1 Wirt-Vertrauen)!`,
                    'good'
                  );
                  const victory = checkVictory(next);
                  return victory ? applyVictoryOrChoice(next, victory) : next;
                }

                // Bank / Juwelier Schachtraub
                p.cash += res.totalLoot;
                p.points += res.pointsEarned;
                p.wanted = Math.min(100, p.wanted + sh.wantedGain);
                p.crimesCommitted += 1;
                p.campaignStats = {
                  ...p.campaignStats,
                  majorHeistsWon: (p.campaignStats?.majorHeistsWon ?? 0) + 1,
                };
                const c1 = advanceContracts(p, { type: 'earn_cash', amount: res.totalLoot });
                const c2 = advanceContracts(c1.player, { type: 'commit_crimes' });
                if (c1.completed.length + c2.completed.length > 0) sidAudio.contractDone();
                p = c2.player;

                let next: GameState = {
                  ...prev,
                  activeShaftHeist: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? p : pl
                  ),
                };
                next = addLog(
                  next,
                  `SCHACHTRAUB (${sh.title}): ${p.name} erbeutet ${formatMoney(res.totalLoot)} (+${res.pointsEarned} Pkt.)${
                    res.hitsTaken === 0 && !res.autoResolved ? ' · 0 Treffer!' : ''
                  }!`,
                  'good'
                );
                const victory = checkVictory(next);
                return victory ? applyVictoryOrChoice(next, victory) : next;
              }

              // Fehlschlag / Alarm
              if (sh.source === 'bar_job') {
                p.hp = Math.max(15, p.hp - 12);
                p.wanted = Math.min(100, p.wanted + 12);
                const next: GameState = {
                  ...prev,
                  activeShaftHeist: null,
                  players: prev.players.map((pl, i) =>
                    i === prev.currentPlayerIndex ? p : pl
                  ),
                };
                return addLog(
                  next,
                  `SCHACHTRAUB ABGEBROCHEN (${sh.title}): Alarm ausgelöst! -12 HP, +12% Fahndung.`,
                  'warn'
                );
              }

              if (sh.fallbackEnemy) {
                return {
                  ...prev,
                  activeShaftHeist: null,
                  activeCombat: {
                    enemy: sh.fallbackEnemy,
                    playerCover: false,
                    round: 1,
                    log: ['ALARM IM SCHACHT! Die Sicherheitswachen eröffnen das Feuer!'],
                    finished: false,
                  },
                };
              }

              return { ...prev, activeShaftHeist: null };
            });
          }}
        />
      )}

      {barBoardLoc && gameState && activePlayer && !activePlayer.isAI && (
        <BarJobBoardModal
          barLocationId={barBoardLoc}
          player={activePlayer}
          offers={gameState.barJobBoard ?? []}
          onAcceptOffer={(offer) => {
            const barId = barBoardLoc;
            setBarBoardLoc(null);
            setPendingBarOffer({ offer, barId });
          }}
          onTurnInJob={(job: ActiveBarJob) => {
            const bonusCash =
              Math.round((job.rewardCash * BAR_RETURN_BONUS_MULT) / 10) * 10;
            const bonusPts = Math.round(job.rewardPoints * 1.15);
            sidAudio.cash();
            setGameState((prev) => {
              if (!prev) return prev;
              const p = prev.players[prev.currentPlayerIndex];
              const updated: Player = {
                ...p,
                cash: p.cash + bonusCash,
                points: p.points + bonusPts,
                crimesCommitted: p.crimesCommitted + 1,
                barTrust: (p.barTrust ?? 0) + 2,
                barJobsCompleted: (p.barJobsCompleted ?? 0) + 1,
                activeBarJobs: (p.activeBarJobs ?? []).filter((j) => j.uid !== job.uid),
              };
              const r1 = advanceContracts(updated, { type: 'earn_cash', amount: bonusCash });
              const r2 = advanceContracts(r1.player, { type: 'commit_crimes', count: 1 });
              if (r1.completed.length + r2.completed.length > 0) sidAudio.contractDone();
              const next: GameState = {
                ...prev,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? r2.player : pl
                ),
              };
              return addLog(
                next,
                `BAR-ABGABE (+25% BONUS): ${p.name} kassiert ${formatMoney(bonusCash)} & +${bonusPts} Pkt. für „${job.title}“ (+2 Wirt-Vertrauen)!`,
                'good'
              );
            });
          }}
          onAbandonJob={(jobUid) => {
            sidAudio.error();
            setGameState((prev) => {
              if (!prev) return prev;
              const p = prev.players[prev.currentPlayerIndex];
              const job = (p.activeBarJobs ?? []).find((j) => j.uid === jobUid);
              const updated: Player = {
                ...p,
                barTrust: Math.max(0, (p.barTrust ?? 0) - 1),
                activeBarJobs: (p.activeBarJobs ?? []).filter((j) => j.uid !== jobUid),
              };
              const next: GameState = {
                ...prev,
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? updated : pl
                ),
              };
              return addLog(
                next,
                `BAR-AUFTRAG ABGEBROCHEN: „${job?.title ?? 'Auftrag'}“ (-1 Wirt-Vertrauen).`,
                'warn'
              );
            });
          }}
          onClose={() => {
            const loc = barBoardLoc;
            setBarBoardLoc(null);
            setGameState((p) => (p ? { ...p, activeLocation: loc } : p));
          }}
        />
      )}

      {pendingBarOffer && gameState && activePlayer && (
        <TaskDifficultyModal
          title={`Bar-Auftrag: ${pendingBarOffer.offer.title}`}
          subtitle={`Route: ${pendingBarOffer.offer.stages
            .map((st) => LOCATIONS[st.locationId].shortName)
            .join(' → ')} · Frist: ${pendingBarOffer.offer.turnsLimit} Rd.`}
          rewardPreview={`100%-Prämie (inkl. Vertrauens-Bonus): ${formatMoney(
            Math.round(
              (pendingBarOffer.offer.rewardCash *
                getBarTrustTier(activePlayer.barTrust ?? 0).rewardMult) /
                10
            ) * 10
          )} · +25% bei Rückkehr in Bar`}
          onCancel={() => {
            const barId = pendingBarOffer.barId;
            setPendingBarOffer(null);
            setBarBoardLoc(barId);
          }}
          onSelect={(difficulty) => {
            const { offer, barId } = pendingBarOffer;
            setPendingBarOffer(null);
            sidAudio.fanfare();
            setGameState((prev) => {
              if (!prev) return prev;
              const p = prev.players[prev.currentPlayerIndex];
              if ((p.activeBarJobs?.length ?? 0) >= MAX_ACTIVE_BAR_JOBS) return prev;
              const accepted = acceptBarJobOffer(offer, difficulty, barId, p.barTrust ?? 0);
              const updated: Player = {
                ...p,
                activeBarJobs: [...(p.activeBarJobs ?? []), accepted],
              };
              const next: GameState = {
                ...prev,
                barJobBoard: (prev.barJobBoard ?? []).filter((o) => o.uid !== offer.uid),
                players: prev.players.map((pl, i) =>
                  i === prev.currentPlayerIndex ? updated : pl
                ),
              };
              return addLog(
                next,
                `BAR-AUFTRAG ANGENOMMEN: ${p.name} übernimmt „${accepted.title}“ → Ziel: ${
                  LOCATIONS[accepted.stages[0].locationId].shortName
                } (${formatMoney(accepted.rewardCash)}, ${accepted.turnsLeft} Rd.).`,
                'info'
              );
            });
          }}
        />
      )}

      {/* Endgame-Wahl: Sieg feiern vs. Endlos-Imperium */}
      {gameState && gameState.endlessChoicePending && (
        <div
          className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Sieg erreicht"
        >
          <div className="w-full max-w-lg bg-[#000000] border-4 border-[#EDF171] p-5 flex flex-col gap-4 text-center">
            <div className="font-c64 text-sm sm:text-base text-[#EDF171]">
              ★ CHICAGO EROBERT! ★
            </div>
            <p className="font-term text-sm text-white leading-relaxed">
              {gameState.endlessChoicePending.reason}
            </p>
            <p className="font-term text-xs text-[#B2B2B2] leading-relaxed">
              Willst du deinen Sieg jetzt in der <strong className="text-[#EDF171]">Hall of Fame</strong> verewigen
              oder im <strong className="text-[#75CEC8]">Endlos-Imperium</strong> ohne Zeitlimit
              weiterspielen (inkl. FBI-/Steuer-Razzien alle 3 Runden)?
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  sidAudio.fanfare();
                  setGameState((prev) => {
                    if (!prev || !prev.endlessChoicePending) return prev;
                    return {
                      ...prev,
                      phase: 'GAME_OVER',
                      winnerId: prev.endlessChoicePending.winnerId,
                      winReason: prev.endlessChoicePending.reason,
                      endlessChoicePending: null,
                    };
                  });
                }}
                className="w-full min-h-[48px] px-4 py-3 bg-[#EDF171] hover:bg-white text-black font-c64 text-[11px] border-2 border-white cursor-pointer"
              >
                SIEG FEIERN (HALL OF FAME)
              </button>
              <button
                type="button"
                onClick={() => {
                  markScenarioCompleted(gameState.scenarioId ?? 'classic');
                  tryUnlockTrophy('endless_mogul');
                  setGameState((prev) => {
                    if (!prev) return prev;
                    const next: GameState = {
                      ...prev,
                      endlessMode: true,
                      endYear: null,
                      endlessChoicePending: null,
                    };
                    return addLog(
                      next,
                      'ENDLOS-IMPERIUM GESTARTET! Kein Zeitlimit mehr — alle 3 Runden drohen FBI-/Steuer-Razzien. Ruhestand jederzeit über „Imperium“.',
                      'news'
                    );
                  });
                }}
                className="w-full min-h-[48px] px-4 py-3 bg-[#2E2C9B] hover:bg-[#706DEB] text-white font-c64 text-[11px] border-2 border-[#75CEC8] cursor-pointer"
              >
                ENDLOS-IMPERIUM WEITERSPIELEN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trophäen-Toast */}
      {trophyToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[60] bg-[#0D2310] border-2 border-[#EDF171] px-4 py-2.5 shadow-lg flex items-center gap-3 max-w-[92vw]"
        >
          <span className="text-xl shrink-0">{trophyToast.icon}</span>
          <div className="min-w-0">
            <div className="font-c64 text-[9px] text-[#A9FF9F]">TROPHÄE FREIGESCHALTET!</div>
            <div className="font-term text-xs font-bold text-[#EDF171] truncate">
              {trophyToast.name} — <span className="text-white font-normal">{trophyToast.desc}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const StatLine: React.FC<{ label: string; value: string; color?: string }> = ({
  label,
  value,
  color = 'text-white',
}) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-[#B2B2B2] truncate">{label}</span>
    <span className={`font-semibold shrink-0 truncate max-w-[62%] ${color}`}>{value}</span>
  </div>
);
