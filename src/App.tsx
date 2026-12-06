/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Monitor,
  Music,
  Save,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sidAudio } from './audio/sidAudio';
import { ChicagoMapCanvas } from './canvas/ChicagoMapCanvas';
import { C64BootScreen } from './components/C64BootScreen';
import { CasinoModal } from './components/CasinoModal';
import { CourtModal } from './components/CourtModal';
import { DiskModal } from './components/DiskModal';
import { GameOverScreen } from './components/GameOverScreen';
import { LocationModal } from './components/LocationModal';
import { ShootoutModal } from './components/ShootoutModal';
import { TitleScreen } from './components/TitleScreen';
import { TurnSummaryOverlay } from './components/TurnSummaryOverlay';
import { CHICAGO_GRID, LOCATIONS } from './game/constants';
import {
  addLog,
  advanceWorldEvents,
  checkVictory,
  createInitialGameState,
  deleteSaveSlot,
  executeAITurn,
  findPath,
  formatDate,
  formatMoney,
  getCar,
  getCombatPower,
  getMaxCargo,
  getNextRank,
  getRank,
  getWeapon,
  isWalkable,
  listSaveSlots,
  loadGameFromSlot,
  processMonthlyLedgerForPlayer,
  randInt,
  saveGameToSlot,
} from './game/engine';
import type {
  CombatEnemy,
  GameConfig,
  GameState,
  LocationId,
  Player,
  SaveSlotMeta,
} from './game/types';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [booted, setBooted] = useState(false);
  const [crtOn, setCrtOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [diskMode, setDiskMode] = useState<'save_load' | 'manual' | null>(null);
  const [saveSlots, setSaveSlots] = useState<Array<SaveSlotMeta | null>>(() =>
    listSaveSlots()
  );
  const [hoveredLoc, setHoveredLoc] = useState<LocationId | null>(null);
  const [sideTab, setSideTab] = useState<'status' | 'log' | 'ranks'>('status');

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

  const handleStartGame = (config: GameConfig) => {
    setGameState(createInitialGameState(config));
    setSideTab('status');
  };

  // --- Verhaftung / Gericht auslösen ---
  const triggerArrest = useCallback((charge: string, baseSentence: number) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = prev.players[prev.currentPlayerIndex];
      const rank = getRank(p.points);
      const bailCost = Math.max(250, baseSentence * 360 + rank.level * 120);
      const lawyerCost = Math.round(bailCost * 0.55);
      const bribeCost = Math.round(bailCost * 0.7);
      return {
        ...prev,
        activeLocation: null,
        activeCasino: false,
        activeCombat: null,
        activeCourt: {
          playerId: p.id,
          charge,
          bailCost,
          lawyerCost,
          bribeCost,
          baseSentence,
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

  // --- Spieler bewegen (Klick auf Ziel oder 1 Schritt) ---
  const movePlayerTo = useCallback(
    (tx: number, ty: number) => {
      setGameState((prev) => {
        if (
          !prev ||
          prev.phase !== 'PLAYING' ||
          prev.activeLocation ||
          prev.activeCombat ||
          prev.activeCasino ||
          prev.activeCourt ||
          prev.turnSummary
        ) {
          return prev;
        }
        const p = prev.players[prev.currentPlayerIndex];
        if (!p || !p.alive || p.isAI) return prev;
        if (p.jailTurns > 0) {
          sidAudio.error();
          return addLog(prev, `${p.name} sitzt noch ${p.jailTurns} Monat(e) im Knast.`, 'bad');
        }

        // Klick auf eigenes Gebäude -> direkt betreten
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

        // 1. Geldtransporter abgefangen?
        if (next.armoredCar.active && next.armoredCar.x === tx && next.armoredCar.y === ty) {
          sidAudio.siren();
          const loot = next.armoredCar.loot ?? 6000;
          return {
            ...next,
            activeCombat: {
              enemy: {
                name: 'Geldtransporter-Eskorte',
                type: 'armored',
                hp: next.difficulty === 'hard' ? 190 : 155,
                maxHp: next.difficulty === 'hard' ? 190 : 155,
                power: next.difficulty === 'hard' ? 44 : 34,
                count: 4,
                rewardCash: loot,
                rewardPoints: 950,
                wantedGain: 35,
                onWinAction: 'armored_heist',
              },
              playerCover: false,
              round: 1,
              log: [`Überfall auf den Geldtransporter (${formatMoney(loot)})!`],
              finished: false,
            },
          };
        }

        // 2. Polizeistreife getroffen bei Fahndung >= 20?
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

        // 3. Gebäude betreten?
        const tile = CHICAGO_GRID[ty][tx];
        if (tile.locationId) {
          sidAudio.enterBuilding();
          next.activeLocation = tile.locationId;
        }

        return next;
      });
    },
    []
  );

  // --- Zug beenden ---
  const endTurn = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.phase !== 'PLAYING') return prev;
      const aliveIdx = prev.players
        .map((p, i) => (p.alive ? i : -1))
        .filter((i) => i >= 0);
      if (aliveIdx.length === 0) return prev;

      // Monatsabrechnung für aktuellen Spieler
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

      // Nächsten lebenden Spieler bestimmen
      let nextIdx = (nextState.currentPlayerIndex + 1) % nextState.players.length;
      let wrapped = nextIdx <= nextState.currentPlayerIndex;
      let guard = 0;
      while (!nextState.players[nextIdx].alive && guard < nextState.players.length) {
        nextIdx = (nextIdx + 1) % nextState.players.length;
        if (nextIdx === 0) wrapped = true;
        guard += 1;
      }

      let nextRound = nextState.round;
      let nextMonth = nextState.month;
      let nextYear = nextState.year;

      if (wrapped || aliveIdx.length === 1) {
        nextRound += 1;
        nextMonth += 1;
        if (nextMonth > 12) {
          nextMonth = 1;
          nextYear += 1;
        }
        nextState = {
          ...nextState,
          round: nextRound,
          month: nextMonth,
          year: nextYear,
        };
        nextState = advanceWorldEvents(nextState);
      }

      nextState = {
        ...nextState,
        currentPlayerIndex: nextIdx,
        activeLocation: null,
        activeCasino: false,
        actionsTakenThisTurn: 0,
      };

      const victory = checkVictory(nextState);
      if (victory) {
        sidAudio.rankUp();
        return {
          ...nextState,
          phase: 'GAME_OVER',
          winnerId: victory.winnerId,
          winReason: victory.reason,
          turnSummary: null,
        };
      }

      const wasHuman = !prev.players[prev.currentPlayerIndex].isAI;
      return {
        ...nextState,
        turnSummary: wasHuman ? summary : null,
      };
    });
  }, []);

  // --- KI-Zug automatisch ausführen ---
  useEffect(() => {
    if (!gameState || gameState.phase !== 'PLAYING') return;
    if (
      gameState.turnSummary ||
      gameState.activeLocation ||
      gameState.activeCombat ||
      gameState.activeCasino ||
      gameState.activeCourt
    ) {
      return;
    }
    const cur = gameState.players[gameState.currentPlayerIndex];
    if (!cur || !cur.isAI) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        return executeAITurn(prev, prev.currentPlayerIndex);
      });
      window.setTimeout(() => {
        endTurn();
      }, 320);
    }, 480);

    return () => window.clearTimeout(timer);
  }, [gameState, endTurn]);

  // --- Tastatursteuerung (C64-Feeling) ---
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
        setGameState((prev) => (prev ? { ...prev, turnSummary: null } : prev));
        return;
      }

      if (
        gameState.activeLocation ||
        gameState.activeCombat ||
        gameState.activeCasino ||
        gameState.activeCourt ||
        diskMode
      ) {
        return;
      }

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
          return {
            ...prev,
            activeCombat: combat,
          };
        } else {
          combat.log.unshift('Flucht misslungen! Der Gegner deckt dich mit Feuer ein.');
        }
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
        const tag = accMult >= 1.45 ? ' (KRITISCHER VOLLTREFFER!)' : '';
        combat.log.unshift(`Du triffst ${enemy.name} für ${dmg} Schaden${tag}!`);
      }

      // Gegner besiegt?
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

      // Gegenangriff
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
          combat.log.unshift(
            'Du brichst zusammen und erwachst im St. Mercy Hospital (halbes Bargeld weg)!'
          );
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
      const p = { ...next.players[next.currentPlayerIndex] };

      if (outcome === 'win') {
        p.cash += enemy.rewardCash;
        p.points += enemy.rewardPoints;
        p.wanted = Math.min(100, p.wanted + enemy.wantedGain);
        p.shootoutsWon += 1;
        p.crimesCommitted += 1;

        if (enemy.onWinAction === 'armored_heist') {
          p.robbedArmoredCar = true;
          next.armoredCar = { x: 0, y: 0, active: false, loot: 0, turnsLeft: 0 };
        }
        if (enemy.onWinAction === 'mayor_hit') {
          p.eliminatedMayor = true;
        }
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
        }

        next.players = next.players.map((pl, i) =>
          i === next.currentPlayerIndex ? p : pl
        );
        next = addLog(
          next,
          `${p.name} besiegt ${enemy.name}! (+${formatMoney(enemy.rewardCash)}, +${enemy.rewardPoints} Pkt.)`,
          'good'
        );

        const victory = checkVictory(next);
        if (victory) {
          sidAudio.rankUp();
          return {
            ...next,
            phase: 'GAME_OVER',
            winnerId: victory.winnerId,
            winReason: victory.reason,
          };
        }
        return next;
      }

      if (outcome === 'arrested') {
        const rank = getRank(p.points);
        const sent = enemy.onWinAction === 'bank_heist' ? 4 : 2;
        const bail = Math.max(400, sent * 420 + rank.level * 150);
        return {
          ...next,
          activeCourt: {
            playerId: p.id,
            charge: `Bewaffneter Widerstand (${enemy.name})`,
            bailCost: bail,
            lawyerCost: Math.round(bail * 0.55),
            bribeCost: Math.round(bail * 0.7),
            baseSentence: sent,
            resolved: false,
          },
        };
      }

      return addLog(next, `${p.name} bricht das Gefecht ab.`, 'warn');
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
        c.resultText = `Kaution von ${formatMoney(c.bailCost)} bezahlt. Du verlässt das Gericht als freier Mann!`;
      } else if (choice === 'lawyer') {
        p.cash -= c.lawyerCost;
        if (Math.random() < 0.65) {
          sidAudio.fanfare();
          p.wanted = Math.max(0, p.wanted - 20);
          c.resolved = true;
          c.resultText = 'FREISPRUCH! Dein Star-Anwalt zerlegt die Beweise der Polizei.';
        } else {
          sidAudio.jailDoor();
          p.jailTurns = Math.max(1, c.baseSentence - 1);
          p.movesLeft = 0;
          p.x = LOCATIONS.police.x;
          p.y = LOCATIONS.police.y;
          c.resolved = true;
          c.resultText = `Strafmilderung: Trotz Anwalt ${p.jailTurns} Monat(e) Gefängnis.`;
        }
      } else if (choice === 'bribe') {
        p.cash -= c.bribeCost;
        if (Math.random() < 0.74) {
          sidAudio.cash();
          p.wanted = Math.max(0, p.wanted - 35);
          p.points += 80;
          c.resolved = true;
          c.resultText = 'Der Richter zwinkert: „Verfahren eingestellt!“ (-35% Fahndung, +80 Pkt.)';
        } else {
          sidAudio.jailDoor();
          p.jailTurns = c.baseSentence + 2;
          p.movesLeft = 0;
          p.x = LOCATIONS.police.x;
          p.y = LOCATIONS.police.y;
          c.resolved = true;
          c.resultText = `AUFGEFLOGEN! Wegen Bestechung ${p.jailTurns} Monate Haft!`;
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

  // --- Gefängnisausbruch ---
  const handleJailBreak = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      const p = { ...prev.players[prev.currentPlayerIndex] };
      if (p.jailTurns <= 0) return prev;
      if (Math.random() < 0.42) {
        sidAudio.fanfare();
        p.jailTurns = 0;
        p.movesLeft = 2;
        p.wanted = Math.min(100, p.wanted + 25);
        p.points += 150;
        const next = {
          ...prev,
          players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
        };
        return addLog(next, `${p.name} gelingt der spektakuläre Ausbruch! (+150 Pkt.)`, 'good');
      } else {
        sidAudio.jailDoor();
        p.jailTurns += 1;
        const next = {
          ...prev,
          players: prev.players.map((pl, i) => (i === prev.currentPlayerIndex ? p : pl)),
        };
        return addLog(next, `Ausbruch gescheitert! +1 Monat Einzelhaft für ${p.name}.`, 'bad');
      }
    });
  };

  const activePlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const currentTileLoc =
    activePlayer ? CHICAGO_GRID[activePlayer.y][activePlayer.x].locationId ?? null : null;
  const activeRank = activePlayer ? getRank(activePlayer.points) : null;
  const nextRank = activePlayer ? getNextRank(activePlayer.points) : null;
  const activeCar = activePlayer ? getCar(activePlayer.carId) : null;
  const activeWeapon = activePlayer ? getWeapon(activePlayer.weaponId) : null;

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-zinc-100 flex flex-col">
      {/* 3-Zonen Top Bar */}
      <header className="w-full border-b border-zinc-800 bg-[#0A0A0A]">
        <div className="max-w-[1440px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              setGameState(null);
              setBooted(true);
            }}
            className="font-c64 text-xs sm:text-sm text-[#EDF171] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            MAFIA 1986
          </button>

          <nav className="flex items-center gap-1 sm:gap-3 overflow-x-auto">
            <button
              type="button"
              onClick={toggleSfx}
              className="min-h-[38px] px-2.5 text-xs font-term text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="8-Bit Soundeffekte"
            >
              {sfxOn ? <Volume2 className="w-4 h-4 text-[#A9FF9F]" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
              <span className="hidden sm:inline">SFX</span>
            </button>
            <button
              type="button"
              onClick={toggleMusic}
              className="min-h-[38px] px-2.5 text-xs font-term text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="SID Chiptune Musik"
            >
              <Music className={`w-4 h-4 ${musicOn ? 'text-[#EDF171]' : 'text-zinc-500'}`} />
              <span className="hidden sm:inline">SID-Musik</span>
            </button>
            <button
              type="button"
              onClick={() => setCrtOn((v) => !v)}
              className="min-h-[38px] px-2.5 text-xs font-term text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="CRT Scanlines umschalten"
            >
              <Monitor className={`w-4 h-4 ${crtOn ? 'text-[#75CEC8]' : 'text-zinc-500'}`} />
              <span className="hidden sm:inline">CRT</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                setDiskMode('manual');
              }}
              className="min-h-[38px] px-2.5 text-xs font-term text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-zinc-400" />
              <span className="hidden sm:inline">Anleitung</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              refreshSlots();
              setDiskMode('save_load');
            }}
            className="min-h-[38px] px-3 py-1.5 bg-zinc-900 hover:bg-[#2E2C9B] border border-zinc-700 text-xs font-term text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#EDF171]" />
            <span>Diskette</span>
          </button>
        </div>
      </header>

      {/* C64 Monitor-Rahmen */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto p-2 sm:p-4 flex flex-col">
        <div className="relative bg-[#141418] border border-zinc-800 p-2 sm:p-3 flex-1 flex flex-col">
          {crtOn && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed sm:absolute inset-0 z-30 crt-scanlines crt-vignette opacity-45"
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
              hasSaves={saveSlots.some(Boolean)}
            />
          ) : gameState.phase === 'GAME_OVER' ? (
            <GameOverScreen
              state={gameState}
              onRestart={() => setGameState(null)}
            />
          ) : (
            /* === AKTIVES SPIEL === */
            <div className="bg-black border-2 border-[#2E2C9B] p-2 sm:p-3 flex flex-col gap-3 flex-1">
              {/* Kompakte HUD-Leiste */}
              {activePlayer && activeRank && (
                <div className="bg-[#121226] border border-[#706DEB] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-term text-xs">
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
                  <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs">
                    <span>
                      Datum: <strong className="text-[#EDF171]">{formatDate(gameState.year, gameState.month)}</strong>
                      {gameState.endYear ? ` / ${gameState.endYear}` : ''}
                    </span>
                    <span>
                      Bar: <strong className="text-[#A9FF9F]">{formatMoney(activePlayer.cash)}</strong>
                    </span>
                    <span>
                      Punkte: <strong className="text-[#EDF171]">{activePlayer.points.toLocaleString('de-DE')}</strong>
                    </span>
                    <span>
                      Züge: <strong className="text-white">{activePlayer.movesLeft} BP</strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Hauptbereich: Links Chicago-Karte, Rechts C64-Terminal */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start flex-1">
                {/* Karte */}
                <div className="xl:col-span-8 flex flex-col gap-2">
                  <ChicagoMapCanvas
                    state={gameState}
                    onTileClick={movePlayerTo}
                    onInspectLocation={setHoveredLoc}
                  />

                  {/* Infozeile unter der Karte */}
                  <div className="bg-[#121226] border border-[#4A4A4A] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-term text-xs">
                    <div className="text-[#75CEC8] truncate">
                      {hoveredLoc
                        ? `${LOCATIONS[hoveredLoc].name} — ${LOCATIONS[hoveredLoc].subtitle}`
                        : currentTileLoc
                        ? `Standort: ${LOCATIONS[currentTileLoc].name}`
                        : 'Klicke auf ein gelb umrandetes Feld oder nutze Pfeiltasten / WASD.'}
                    </div>
                    <div className="text-[#B2B2B2] shrink-0">
                      Whisky Hafen {formatMoney(gameState.market.harborBuy)} → Kneipe{' '}
                      {formatMoney(gameState.market.pubSell)} / Casino{' '}
                      {formatMoney(gameState.market.casinoSell)}
                    </div>
                  </div>

                  {/* Mobile Touch D-Pad + Direktaktionen */}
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

                {/* Rechtes C64-Terminal */}
                <aside className="xl:col-span-4 bg-[#10101E] border-2 border-[#706DEB] flex flex-col font-term">
                  {/* Tabs */}
                  <div className="grid grid-cols-3 border-b border-[#706DEB] text-xs font-bold">
                    {[
                      { id: 'status', label: 'STATUS' },
                      { id: 'log', label: 'CHRONIK' },
                      { id: 'ranks', label: 'BOSSES' },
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

                  {activePlayer && activeRank && sideTab === 'status' && (
                    <div className="p-3.5 flex flex-col gap-3 text-xs">
                      {/* Primäre Aktionen */}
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

                      {/* Lebensenergie & Fahndung */}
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

                      {/* Finanzen */}
                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="text-[#75CEC8] font-bold mb-0.5">FINANZEN</div>
                        <StatLine label="Bargeld" value={formatMoney(activePlayer.cash)} color="text-[#A9FF9F]" />
                        {activePlayer.fakeCash > 0 && (
                          <StatLine label="Falschgeld (Blüten)" value={formatMoney(activePlayer.fakeCash)} color="text-[#C46C71]" />
                        )}
                        <StatLine label="Bankkonto (+2,5%)" value={formatMoney(activePlayer.bankBalance)} />
                        <StatLine label="Kredit-Anlage (+8%)" value={formatMoney(activePlayer.loanInvestment)} color="text-[#EDF171]" />
                        {activePlayer.loanAmount > 0 && (
                          <StatLine
                            label={`Schulden (${activePlayer.loanRoundsLeft} Rnd.!)`}
                            value={`-${formatMoney(activePlayer.loanAmount)}`}
                            color="text-[#C46C71]"
                          />
                        )}
                      </div>

                      {/* Ausrüstung & Bande */}
                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="text-[#75CEC8] font-bold mb-0.5">AUSRÜSTUNG &amp; BANDE</div>
                        <StatLine label="Waffe" value={activeWeapon?.name ?? 'Fäuste'} />
                        <StatLine
                          label="Fahrzeug"
                          value={activeCar ? `${activeCar.name} (${activePlayer.carCondition}%)` : 'Zu Fuß'}
                        />
                        <StatLine
                          label="Bande"
                          value={`${activePlayer.gangCount} Mann (${formatMoney(activePlayer.gangWages)}/M)`}
                        />
                        <StatLine
                          label="Kampfkraft"
                          value={`${getCombatPower(activePlayer)} ATK${activePlayer.dynamite > 0 ? ` · ${activePlayer.dynamite} Dyn.` : ''}`}
                          color="text-[#EDF171]"
                        />
                        <StatLine
                          label="Whisky-Fässer"
                          value={`${activePlayer.booze} / ${getMaxCargo(activePlayer)}`}
                        />
                      </div>

                      {/* Karriere-Fortschritt */}
                      <div className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col gap-1">
                        <div className="flex justify-between">
                          <span className="text-[#75CEC8] font-bold">SIEG-CHECKLISTE</span>
                          {nextRank && (
                            <span className="text-[#7B7B7B]">
                              Nächster: {nextRank.minPoints}
                            </span>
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

                      {/* Letzte Meldung */}
                      {gameState.logs[0] && (
                        <div className="bg-[#191930] border border-[#2E2C9B] p-2 text-[11px] text-[#EDF171]">
                          <span className="text-[#75CEC8]">{gameState.logs[0].date}: </span>
                          {gameState.logs[0].text}
                        </div>
                      )}
                    </div>
                  )}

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

                  {sideTab === 'ranks' && (
                    <div className="p-3 flex flex-col gap-2 text-xs">
                      {[...gameState.players]
                        .sort((a, b) => b.points - a.points)
                        .map((p, idx) => {
                          const terrCount = Object.values(gameState.territories).filter(
                            (t) => t?.ownerId === p.id
                          ).length;
                          return (
                            <div
                              key={p.id}
                              className="bg-black border border-[#4A4A4A] p-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold truncate" style={{ color: p.color }}>
                                  {idx + 1}. {p.name} {p.isAI ? '(CPU)' : ''}
                                </div>
                                <div className="text-[11px] text-[#B2B2B2]">
                                  {getRank(p.points).title} · Gebiete: {terrCount} · Bande: {p.gangCount}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-[#EDF171] font-bold">
                                  {p.points} Pkt.
                                </div>
                                <div className="text-[11px] text-[#A9FF9F]">
                                  {formatMoney(p.cash)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {gameState && gameState.activeLocation && (
        <LocationModal
          state={gameState}
          locationId={gameState.activeLocation}
          onClose={() =>
            setGameState((p) => (p ? { ...p, activeLocation: null } : p))
          }
          onUpdatePlayer={handleUpdatePlayer}
          onStartCombat={startCombat}
          onOpenCasino={() =>
            setGameState((p) =>
              p ? { ...p, activeLocation: null, activeCasino: true } : p
            )
          }
          onTriggerArrest={triggerArrest}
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
          onCashDelta={(delta, logText, tone) =>
            handleUpdatePlayer(
              (p) => ({
                ...p,
                cash: Math.max(0, p.cash + delta),
                points: delta > 0 ? p.points + Math.min(80, Math.round(delta / 25)) : p.points,
              }),
              logText,
              tone
            )
          }
          onClose={() =>
            setGameState((p) => (p ? { ...p, activeCasino: false } : p))
          }
        />
      )}

      {gameState && gameState.activeCourt && activePlayer && (
        <CourtModal
          player={activePlayer}
          court={gameState.activeCourt}
          onDecision={handleCourtDecision}
          onClose={() =>
            setGameState((p) => (p ? { ...p, activeCourt: null } : p))
          }
        />
      )}

      {gameState && gameState.turnSummary && (
        <TurnSummaryOverlay
          summary={gameState.turnSummary}
          onContinue={() =>
            setGameState((p) => (p ? { ...p, turnSummary: null } : p))
          }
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
    <span className={`font-semibold shrink-0 ${color}`}>{value}</span>
  </div>
);
