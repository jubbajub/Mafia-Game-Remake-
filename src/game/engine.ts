import {
  BANK_INTEREST_RATE,
  BASE_FOOT_CARGO,
  BASE_FOOT_MOVES,
  CARS,
  CHICAGO_GRID,
  ESCALATION_LABELS,
  GOOD_IDS,
  GOODS,
  INVESTMENT_INTEREST_RATE,
  LOAN_DEADLINE_ROUNDS,
  LOAN_INTEREST_RATE,
  LOCATION_LIST,
  LOCATIONS,
  MAP_COLS,
  MAP_ROWS,
  MONTH_NAMES,
  PLAYER_COLORS,
  RANKS,
  SAVE_STORAGE_PREFIX,
  SPECIALISTS,
  WEAPONS,
  WORLD_EFFECTS,
} from './constants';
import { generateBarJobBoard, tickPlayerBarJobs } from './barJobs';
import { BUSINESS_LEVELS, getActiveSupplyChains, SCENARIOS } from './meta';
import type {
  CarDef,
  Contract,
  GameConfig,
  GameState,
  GoodId,
  GoodMarketQuote,
  HideoutUpgradeId,
  LocationId,
  LogEntry,
  MarketPrices,
  Player,
  PriceTrend,
  RandomEventState,
  RankDef,
  RelationEntry,
  SaveSlotMeta,
  SpecialistId,
  TurnSummaryData,
  WeaponDef,
  WorldEffect,
} from './types';

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function formatMoney(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(amount)).toLocaleString('de-DE')}`;
}

export function formatDate(year: number, month: number): string {
  const m = MONTH_NAMES[(month - 1) % 12] ?? 'JAN';
  return `${m} ${year}`;
}

export function getRank(points: number): RankDef {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (points >= r.minPoints) current = r;
  }
  return current;
}

export function getNextRank(points: number): RankDef | null {
  for (const r of RANKS) {
    if (points < r.minPoints) return r;
  }
  return null;
}

export function getWeapon(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getCar(id: string | null): CarDef | null {
  if (!id) return null;
  return CARS.find((c) => c.id === id) ?? null;
}

export function hasSpecialist(player: Player, id: SpecialistId): boolean {
  return Array.isArray(player.specialists) && player.specialists.includes(id);
}

export function hasUpgrade(player: Player, id: HideoutUpgradeId): boolean {
  return Array.isArray(player.upgrades) && player.upgrades.includes(id);
}

export function getSpecialistWages(player: Player): number {
  if (!Array.isArray(player.specialists)) return 0;
  return player.specialists.reduce((sum, id) => {
    const def = SPECIALISTS.find((s) => s.id === id);
    return sum + (def?.monthlyWage ?? 0);
  }, 0);
}

export function getTotalGoods(player: Player): number {
  const g = player.goods;
  if (!g) return player.booze ?? 0;
  return GOOD_IDS.reduce((sum, id) => sum + (g[id] ?? 0), 0);
}

export function getMaxMoves(player: Player): number {
  const car = getCar(player.carId);
  const base = car && player.carCondition > 15 ? car.moves : BASE_FOOT_MOVES;
  return base + (hasSpecialist(player, 'driver') ? 2 : 0);
}

export function getMaxCargo(player: Player): number {
  const car = getCar(player.carId);
  const carBonus = car && player.carCondition > 15 ? car.cargo : 0;
  const cellarBonus = hasUpgrade(player, 'cellar') ? 6 : 0;
  return BASE_FOOT_CARGO + carBonus + cellarBonus;
}

export function getCombatPower(player: Player): number {
  const w = getWeapon(player.weaponId);
  const rank = getRank(player.points);
  const car = getCar(player.carId);
  const carArmor = car && player.carCondition > 20 ? Math.round(car.armor * 0.35) : 0;
  const vestBonus = player.armorVest ? 14 : 0;
  const gangWeaponBonus = Math.min(player.gangCount, player.gangWeapons) * 8;
  const armoryBonus = hasUpgrade(player, 'armory') ? 12 : 0;
  return (
    w.power +
    player.gangPower +
    gangWeaponBonus +
    armoryBonus +
    Math.round(rank.respectBonus * 0.35) +
    carArmor +
    vestBonus
  );
}

export function getChaseShields(player: Player): number {
  let shields = 1;
  if (hasSpecialist(player, 'driver')) shields += 1;
  if (player.carId === 'packard' && player.carCondition > 20) shields += 1;
  return shields;
}

export function relationKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function getRelation(
  relations: Record<string, RelationEntry>,
  a: number,
  b: number
): RelationEntry {
  return (
    relations[relationKey(a, b)] ?? {
      status: 'neutral',
      truceTurns: 0,
      tension: 15,
    }
  );
}

export function setRelation(
  relations: Record<string, RelationEntry>,
  a: number,
  b: number,
  entry: RelationEntry
): Record<string, RelationEntry> {
  return {
    ...relations,
    [relationKey(a, b)]: entry,
  };
}

export function computeEscalation(state: GameState): 1 | 2 | 3 | 4 {
  const alive = state.players.filter((p) => p.alive);
  const topPoints = alive.reduce((m, p) => Math.max(m, p.points), 0);
  const maxWanted = alive.reduce((m, p) => Math.max(m, p.wanted), 0);
  const score =
    (state.round >= 6 ? 1 : 0) +
    (state.round >= 14 ? 1 : 0) +
    (topPoints >= 1200 ? 1 : 0) +
    (topPoints >= 3500 ? 1 : 0) +
    (maxWanted >= 55 ? 1 : 0) +
    (state.difficulty === 'hard' ? 1 : 0) +
    (state.worldEffect?.policeBoost ? 1 : 0);

  if (score >= 5) return 4;
  if (score >= 3) return 3;
  if (score >= 1) return 2;
  return 1;
}

export function pickWorldEffect(): WorldEffect {
  return WORLD_EFFECTS[randInt(0, WORLD_EFFECTS.length - 1)];
}

export function generateMarketPrices(
  effect?: WorldEffect,
  prev?: MarketPrices
): MarketPrices {
  const goods = {} as Record<GoodId, GoodMarketQuote>;
  for (const id of GOOD_IDS) {
    const def = GOODS[id];
    let buy = randInt(def.minBuy, def.maxBuy);
    let sell = randInt(def.minSell, def.maxSell);
    let trend: PriceTrend = 'flat';

    if (effect?.priceBoostGood === id) {
      sell = Math.round(sell * (id === 'cigars' ? 1.4 : 1.35));
      trend = 'boom';
    } else if (effect?.priceDropGood === id) {
      buy = Math.max(20, Math.round(buy * 0.75));
      trend = 'low';
    } else if (prev?.goods?.[id]) {
      const diff = sell - prev.goods[id].sell;
      if (diff >= 20) trend = 'up';
      else if (diff <= -20) trend = 'down';
    }

    sell = Math.max(buy + 35, sell);
    goods[id] = { buy, sell, trend };
  }

  return {
    harborBuy: goods.whisky.buy,
    stationBuy: Math.round(goods.whisky.buy * 1.12),
    pubSell: goods.whisky.sell,
    casinoSell: Math.round(goods.whisky.sell * 1.15),
    goods,
  };
}

export function generateContract(rankLevel: number, salt = 0): Contract {
  const id = `c_${Date.now()}_${randInt(100, 999)}_${salt}`;
  const pool: Array<() => Contract> = [
    () => {
      const g: GoodId = rankLevel >= 3 ? (Math.random() < 0.5 ? 'silk' : 'morphine') : (Math.random() < 0.6 ? 'whisky' : 'cigars');
      const target = g === 'morphine' ? randInt(2, 4) : randInt(3, 6 + Math.min(4, rankLevel));
      return {
        id,
        kind: 'sell_goods',
        goodFilter: g,
        title: `Liefere ${target} ${GOODS[g].shortName}`,
        target,
        progress: 0,
        roundsLeft: 5,
        rewardCash: 320 + target * (g === 'morphine' ? 140 : 65),
        rewardPoints: 140 + target * 25,
      };
    },
    () => {
      const target = randInt(2, 4);
      return {
        id,
        kind: 'commit_crimes',
        title: `Begehe ${target} Coups / Deals`,
        target,
        progress: 0,
        roundsLeft: 4,
        rewardCash: 380 + rankLevel * 120,
        rewardPoints: 160 + rankLevel * 30,
      };
    },
    () => ({
      id,
      kind: 'extort_territory',
      title: 'Erobere 1 Schutzgeld-Gebiet',
      target: 1,
      progress: 0,
      roundsLeft: 6,
      rewardCash: 650 + rankLevel * 150,
      rewardPoints: 260,
    }),
    () => ({
      id,
      kind: 'win_shootout',
      title: 'Gewinne 1 Schießerei / Coup',
      target: 1,
      progress: 0,
      roundsLeft: 5,
      rewardCash: 550 + rankLevel * 160,
      rewardPoints: 240,
    }),
    () => {
      const target = 600 + rankLevel * 450;
      return {
        id,
        kind: 'earn_cash',
        title: `Verdiene ${formatMoney(target)} Cash`,
        target,
        progress: 0,
        roundsLeft: 5,
        rewardCash: Math.round(target * 0.45),
        rewardPoints: 190 + rankLevel * 25,
      };
    },
    () => ({
      id,
      kind: 'low_wanted',
      title: '2 Runden Fahndung ≤ 20%',
      target: 2,
      progress: 0,
      roundsLeft: 4,
      rewardCash: 420 + rankLevel * 90,
      rewardPoints: 150,
    }),
  ];

  // Für Anfänger (Rang 0) einfache Start-Kontrakte bevorzugen
  const maxIdx = rankLevel === 0 ? 2 : pool.length;
  return pool[randInt(0, maxIdx - 1)]();
}

export function advanceContracts(
  player: Player,
  event:
    | { type: 'sell_goods'; good: GoodId; qty: number }
    | { type: 'commit_crimes'; count?: number }
    | { type: 'extort_territory' }
    | { type: 'win_shootout' }
    | { type: 'earn_cash'; amount: number }
    | { type: 'turn_end' }
): { player: Player; completed: Contract[] } {
  const rank = getRank(player.points);
  const completed: Contract[] = [];
  let cashBonus = 0;
  let ptsBonus = 0;

  const updated: Contract[] = [];
  for (const c of player.contracts ?? []) {
    const next = { ...c };
    if (event.type === 'sell_goods' && next.kind === 'sell_goods') {
      if (!next.goodFilter || next.goodFilter === event.good) {
        next.progress += event.qty;
      }
    } else if (event.type === 'commit_crimes' && next.kind === 'commit_crimes') {
      next.progress += event.count ?? 1;
    } else if (event.type === 'extort_territory' && next.kind === 'extort_territory') {
      next.progress += 1;
    } else if (event.type === 'win_shootout' && next.kind === 'win_shootout') {
      next.progress += 1;
    } else if (event.type === 'earn_cash' && next.kind === 'earn_cash' && event.amount > 0) {
      next.progress += event.amount;
    } else if (event.type === 'turn_end') {
      if (next.kind === 'low_wanted' && player.wanted <= 20) {
        next.progress += 1;
      }
      next.roundsLeft -= 1;
    }

    if (next.progress >= next.target) {
      completed.push(next);
      cashBonus += next.rewardCash;
      ptsBonus += next.rewardPoints;
    } else if (next.roundsLeft > 0) {
      updated.push(next);
    }
  }

  // Immer auf 2 aktive Kontrakte auffüllen
  let salt = 1;
  while (updated.length < 2) {
    updated.push(generateContract(rank.level, salt++));
  }

  return {
    player: {
      ...player,
      cash: player.cash + cashBonus,
      points: player.points + ptsBonus,
      contracts: updated,
      contractsCompleted: (player.contractsCompleted ?? 0) + completed.length,
    },
    completed,
  };
}

export function isWalkable(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_COLS || y >= MAP_ROWS) return false;
  const tile = CHICAGO_GRID[y][x];
  return tile.kind === 'road' || tile.kind === 'building' || tile.kind === 'park';
}

export function findPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number
): Array<{ x: number; y: number }> | null {
  if (sx === tx && sy === ty) return [];
  if (!isWalkable(tx, ty)) return null;

  const key = (x: number, y: number) => `${x},${y}`;
  const visited = new Set<string>([key(sx, sy)]);
  const parent = new Map<string, { x: number; y: number }>();
  const queue: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];

  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === tx && cur.y === ty) {
      const path: Array<{ x: number; y: number }> = [];
      let step: { x: number; y: number } | undefined = cur;
      while (step && !(step.x === sx && step.y === sy)) {
        path.push(step);
        step = parent.get(key(step.x, step.y));
      }
      return path.reverse();
    }

    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = key(nx, ny);
      if (visited.has(k) || !isWalkable(nx, ny)) continue;
      const tile = CHICAGO_GRID[ny][nx];
      if (tile.kind === 'building' && !(nx === tx && ny === ty)) continue;
      visited.add(k);
      parent.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function getReachableTiles(
  sx: number,
  sy: number,
  maxSteps: number
): Map<string, number> {
  const key = (x: number, y: number) => `${x},${y}`;
  const dist = new Map<string, number>([[key(sx, sy), 0]]);
  const queue: Array<{ x: number; y: number; d: number }> = [{ x: sx, y: sy, d: 0 }];
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.d >= maxSteps) continue;
    for (const dir of dirs) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!isWalkable(nx, ny)) continue;
      const k = key(nx, ny);
      if (dist.has(k)) continue;
      const nd = cur.d + 1;
      dist.set(k, nd);
      const tile = CHICAGO_GRID[ny][nx];
      if (tile.kind !== 'building') {
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  return dist;
}

export function getRoadTiles(): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      if (CHICAGO_GRID[y][x].kind === 'road') {
        out.push({ x, y });
      }
    }
  }
  return out;
}

export function createInitialGameState(config: GameConfig): GameState {
  const startSpots = [
    { x: 3, y: 6 },
    { x: 6, y: 4 },
    { x: 9, y: 6 },
    { x: 3, y: 2 },
  ];

  const scenarioId = config.scenarioId ?? 'classic';
  const scenario = SCENARIOS[scenarioId] ?? SCENARIOS.classic;
  const startCash =
    config.difficulty === 'hard' ? Math.max(100, Math.round(scenario.startCash * 0.75)) : scenario.startCash;
  const initialEffect = WORLD_EFFECTS[1]; // Günstiger Whisky zum Start
  const initialMarket = generateMarketPrices(initialEffect);

  const players: Player[] = config.players.map((p, idx) => {
    const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
    const spot = startSpots[idx % startSpots.length];
    return {
      id: idx,
      name: p.name.trim().toUpperCase() || `SPIELER ${idx + 1}`,
      isAI: p.isAI,
      color: color.hex,
      colorName: color.name,
      x: spot.x,
      y: spot.y,
      movesLeft: scenario.startCarId ? getCar(scenario.startCarId)?.moves ?? BASE_FOOT_MOVES : BASE_FOOT_MOVES,
      cash: startCash,
      fakeCash: 0,
      fakeCashQuality: 72,
      bankBalance: 0,
      loanAmount: p.isAI ? 0 : scenario.startLoan,
      loanRoundsLeft: !p.isAI && scenario.startLoan > 0 ? LOAN_DEADLINE_ROUNDS : 0,
      loanInvestment: 0,
      points: 0,
      hp: 100,
      maxHp: 100,
      wanted: p.isAI ? 0 : scenario.startWanted,
      jailTurns: 0,
      weaponId: 'fists',
      armorVest: false,
      dynamite: 0,
      carId: p.isAI ? null : scenario.startCarId,
      carCondition: 100,
      booze: p.isAI ? 0 : scenario.startWhisky,
      goods: { whisky: p.isAI ? 0 : scenario.startWhisky, cigars: 0, silk: 0, morphine: 0 },
      gangCount: 0,
      gangPower: 0,
      gangWages: 0,
      gangWeapons: 0,
      specialists: [],
      upgrades: [],
      contracts: [generateContract(0, idx * 10 + 1), generateContract(0, idx * 10 + 2)],
      contractsCompleted: 0,
      robbedArmoredCar: false,
      eliminatedMayor: false,
      crimesCommitted: 0,
      shootoutsWon: 0,
      campaignChapter: 1,
      campaignStats: {
        pubJobsDone: 0,
        boatRunsWon: 0,
        goodsTraded: 0,
        pressGradeBPlus: 0,
        fakeLaundered: 0,
        majorHeistsWon: 0,
        bossesDefeated: 0,
      },
      activeBarJobs: [],
      barTrust: 0,
      barJobsCompleted: 0,
      alive: true,
    };
  });

  const initialBoard = generateBarJobBoard(0, [], null, 1);

  const relations: Record<string, RelationEntry> = {};
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      relations[relationKey(i, j)] = { status: 'neutral', truceTurns: 0, tension: 15 };
    }
  }

  const initialLog: LogEntry = {
    id: 1,
    date: 'JAN 1925',
    text: `Chicago 1925 (${scenario.name}): Start mit $${startCash}. Prüfe Kampagne, Imperium & JOBS!`,
    tone: 'news',
  };

  return {
    phase: 'PLAYING',
    round: 1,
    year: 1925,
    month: 1,
    endYear: config.endYear,
    difficulty: config.difficulty,
    scenarioId,
    endlessMode: false,
    endlessChoicePending: null,
    currentPlayerIndex: 0,
    players,
    territories: {},
    relations,
    police: { x: 5, y: 2, active: true },
    armoredCar: { x: 0, y: 0, active: false, loot: 0, turnsLeft: 0 },
    roadblock: { x: 0, y: 0, active: false, turnsLeft: 0 },
    market: initialMarket,
    worldEffect: initialEffect,
    escalation: scenario.startEscalation,
    logs: [initialLog],
    nextLogId: 2,
    activeLocation: null,
    activeCombat: null,
    activeCasino: false,
    activeCourt: null,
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
    activeShaftHeist: null,
    activeEvent: null,
    activeTurfAttack: null,
    turnSummary: null,
    winnerId: null,
    winReason: null,
    actionsTakenThisTurn: 0,
    pubJobDoneThisTurn: false,
    pubJobBag: [],
    lastPubJobKind: null,
    barJobBoard: initialBoard.offers,
    barJobBag: initialBoard.nextBag,
    lastBarJobId: initialBoard.nextLastId,
  };
}

/**
 * Zieht ein zufälliges Element aus einem fairen Shuffle-Bag, sodass jedes Spiel
 * innerhalb eines Zyklus genau einmal vorkommt (keine Wiederholung bis alle dran waren)
 * und beim Neu-Mischen das zuletzt gespielte nicht direkt wieder als erstes folgt.
 */
export function drawFromShuffleBag<T>(
  allItems: readonly T[],
  currentBag: readonly T[],
  lastItem: T | null = null
): { picked: T; nextBag: T[] } {
  let bag = currentBag.filter((item) => allItems.includes(item));
  if (bag.length === 0) {
    bag = [...allItems];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (lastItem !== null && bag.length > 1 && bag[0] === lastItem) {
      const swapIdx = 1 + Math.floor(Math.random() * (bag.length - 1));
      [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
    }
  }
  const [picked, ...nextBag] = bag;
  return { picked, nextBag };
}

export function addLog(
  state: GameState,
  text: string,
  tone: LogEntry['tone'] = 'info'
): GameState {
  const entry: LogEntry = {
    id: state.nextLogId,
    date: formatDate(state.year, state.month),
    text,
    tone,
  };
  return {
    ...state,
    nextLogId: state.nextLogId + 1,
    logs: [entry, ...state.logs].slice(0, 70),
  };
}

export function getPlayerNetWorth(player: Player, state: GameState): number {
  const car = getCar(player.carId);
  const weapon = getWeapon(player.weaponId);
  let propValue = 0;
  for (const [locId, terr] of Object.entries(state.territories)) {
    if (terr && terr.ownerId === player.id && terr.type === 'owned') {
      const def = LOCATIONS[locId as LocationId];
      propValue += def.buyPrice ?? 0;
    }
  }
  const goodsVal = GOOD_IDS.reduce((sum, id) => {
    const qty = player.goods?.[id] ?? 0;
    const price = state.market.goods?.[id]?.sell ?? 100;
    return sum + qty * price;
  }, 0);

  return (
    player.cash +
    player.bankBalance +
    player.loanInvestment -
    player.loanAmount +
    (car ? Math.round(car.price * 0.6) : 0) +
    Math.round(weapon.price * 0.5) +
    goodsVal +
    propValue
  );
}

export function checkVictory(state: GameState): { winnerId: number; reason: string } | null {
  const alivePlayers = state.players.filter((p) => p.alive);
  if (state.players.length > 1 && alivePlayers.length === 1) {
    return {
      winnerId: alivePlayers[0].id,
      reason: 'Alle rivalisierenden Gangster wurden ausgeschaltet!',
    };
  }
  if (alivePlayers.length === 0) {
    const best = [...state.players].sort((a, b) => b.points - a.points)[0];
    return {
      winnerId: best.id,
      reason: 'Alle Gangster sind gefallen. Höchste Punktzahl gewinnt.',
    };
  }

  if (state.endlessMode) {
    return null;
  }

  for (const p of alivePlayers) {
    const rank = getRank(p.points);
    if (rank.level >= 9 && p.robbedArmoredCar && p.eliminatedMayor) {
      return {
        winnerId: p.id,
        reason: `${p.name} ist CHEF DER UNTERWELT, hat den Geldtransporter geknackt und den Bürgermeister beseitigt!`,
      };
    }
  }

  if (
    state.endYear !== null &&
    state.year >= state.endYear &&
    state.month === 1 &&
    state.currentPlayerIndex === 0 &&
    state.round > 1
  ) {
    const sorted = [...alivePlayers].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return getPlayerNetWorth(b, state) - getPlayerNetWorth(a, state);
    });
    return {
      winnerId: sorted[0].id,
      reason: `Zeitlimit ${state.endYear} erreicht! ${sorted[0].name} siegt nach Punkten.`,
    };
  }

  return null;
}

export function processMonthlyLedgerForPlayer(
  state: GameState,
  playerIndex: number
): { state: GameState; summary: TurnSummaryData } {
  let p = { ...state.players[playerIndex] };
  const prevRank = getRank(p.points);
  let incomeProtection = 0;
  let incomeProperty = 0;

  let camoCount = 0;
  let respectFromLevels = 0;
  for (const terr of Object.values(state.territories)) {
    if (terr && terr.ownerId === p.id) {
      if (terr.type === 'protection') incomeProtection += terr.income;
      if (terr.type === 'owned') {
        const lvl = (terr.level ?? 1) as 1 | 2 | 3 | 4;
        const lvlInfo = BUSINESS_LEVELS[lvl] ?? BUSINESS_LEVELS[1];
        incomeProperty += Math.round(terr.income * lvlInfo.incomeMult);
        respectFromLevels += lvlInfo.respectPerMonth;
      }
      if (terr.camouflaged) camoCount += 1;
    }
  }

  // Lieferketten-Synergien
  const activeChains = getActiveSupplyChains(state.territories, p.id);
  let incomeSupplyChains = 0;
  let autoLaunderedClean = 0;
  for (const chain of activeChains) {
    incomeSupplyChains += chain.monthlyBonusCash;
    if (chain.autoLaunderFake && p.fakeCash > 0) {
      const batch = Math.min(p.fakeCash, chain.autoLaunderFake);
      const clean = Math.round(batch * 0.85);
      p.fakeCash -= batch;
      autoLaunderedClean += clean;
      p.campaignStats = {
        ...p.campaignStats,
        fakeLaundered: (p.campaignStats?.fakeLaundered ?? 0) + batch,
      };
    }
    if (chain.bonusGoods) {
      let free = Math.max(0, getMaxCargo(p) - getTotalGoods(p));
      const updatedGoods = { ...p.goods };
      for (const [gId, qty] of Object.entries(chain.bonusGoods)) {
        if (!qty || free <= 0) continue;
        const add = Math.min(qty, free);
        updatedGoods[gId as GoodId] = (updatedGoods[gId as GoodId] ?? 0) + add;
        free -= add;
      }
      p.goods = updatedGoods;
      p.booze = updatedGoods.whisky;
    }
  }

  const accountantBonus = hasSpecialist(p, 'accountant')
    ? Math.round((incomeProtection + incomeProperty + incomeSupplyChains) * 0.15)
    : 0;

  // Endlos-Modus: FBI/Steuerfahndung alle 3 Runden
  let fbiEndlessFine = 0;
  if (state.endlessMode && !p.isAI && state.round % 3 === 0) {
    const rawFine = Math.round(450 + Math.max(0, state.round - 10) * 65);
    const mitigation = Math.max(
      0.35,
      1 - camoCount * 0.12 - (hasSpecialist(p, 'lawyer') ? 0.2 : 0) - (hasSpecialist(p, 'accountant') ? 0.15 : 0)
    );
    fbiEndlessFine = Math.round(rawFine * mitigation);
  }

  const incomeInvestment = Math.round(p.loanInvestment * INVESTMENT_INTEREST_RATE);
  const incomeBankInterest = Math.round(p.bankBalance * BANK_INTEREST_RATE);
  p.bankBalance += incomeBankInterest;

  const expenseWages = p.gangWages;
  const expenseSpecialists = getSpecialistWages(p);
  let expenseLoanInterest = 0;
  let foreclosed = false;

  if (p.loanAmount > 0) {
    expenseLoanInterest = Math.round(p.loanAmount * LOAN_INTEREST_RATE);
    p.loanAmount += expenseLoanInterest;
    p.loanRoundsLeft -= 1;
  }

  const cashDelta =
    incomeProtection +
    incomeProperty +
    incomeSupplyChains +
    autoLaunderedClean +
    accountantBonus +
    incomeInvestment -
    expenseWages -
    expenseSpecialists -
    fbiEndlessFine;
  p.cash += cashDelta;

  if (p.cash < 0 && p.bankBalance > 0) {
    const cover = Math.min(p.bankBalance, Math.abs(p.cash));
    p.bankBalance -= cover;
    p.cash += cover;
  }

  const newTerritories = { ...state.territories };

  if (p.cash < 0 && p.gangCount > 0) {
    const lost = Math.max(1, Math.ceil(p.gangCount / 2));
    const ratio = (p.gangCount - lost) / p.gangCount;
    p.gangCount -= lost;
    p.gangPower = Math.round(p.gangPower * ratio);
    p.gangWages = Math.round(p.gangWages * ratio);
    p.cash = 0;
  } else if (p.cash < 0) {
    p.cash = 0;
  }

  // 6-Runden-Pfändung
  if (p.loanAmount > 0 && p.loanRoundsLeft <= 0) {
    const totalLiquid = p.cash + p.bankBalance + p.loanInvestment;
    if (totalLiquid >= p.loanAmount) {
      let rem = p.loanAmount;
      const fromCash = Math.min(p.cash, rem);
      p.cash -= fromCash;
      rem -= fromCash;
      const fromBank = Math.min(p.bankBalance, rem);
      p.bankBalance -= fromBank;
      rem -= fromBank;
      const fromInv = Math.min(p.loanInvestment, rem);
      p.loanInvestment -= fromInv;
      p.loanAmount = 0;
      p.loanRoundsLeft = 0;
    } else {
      foreclosed = true;
      p.cash = 50;
      p.bankBalance = 0;
      p.loanInvestment = 0;
      p.carId = null;
      p.booze = 0;
      p.goods = { whisky: 0, cigars: 0, silk: 0, morphine: 0 };
      p.gangCount = 0;
      p.gangPower = 0;
      p.gangWages = 0;
      p.specialists = [];
      p.loanAmount = 0;
      p.loanRoundsLeft = 0;
      p.hp = Math.max(25, p.hp - 25);
      for (const [locId, terr] of Object.entries(newTerritories)) {
        if (terr && terr.ownerId === p.id) {
          delete newTerritories[locId as LocationId];
        }
      }
    }
  }

  // Kontrakte & Bar-Aufträge ticken
  const cRes = advanceContracts(p, { type: 'turn_end' });
  p = cRes.player;
  const bjTick = tickPlayerBarJobs(p);
  p = bjTick.player;

  if (p.wanted > 0) {
    p.wanted = Math.max(0, p.wanted - (state.difficulty === 'hard' ? 2 : 4) - camoCount);
  }
  if (p.jailTurns > 0) {
    p.jailTurns = Math.max(0, p.jailTurns - 1);
  }
  if (incomeProtection + incomeProperty + incomeSupplyChains > 0 || respectFromLevels > 0) {
    p.points +=
      Math.round((incomeProtection + incomeProperty + incomeSupplyChains) / 180) + respectFromLevels;
  }

  p.movesLeft = p.jailTurns > 0 ? 0 : getMaxMoves(p);

  const newRank = getRank(p.points);
  const rankUp = newRank.level > prevRank.level ? newRank.title : undefined;

  let nextState: GameState = {
    ...state,
    players: state.players.map((pl, i) => (i === playerIndex ? p : pl)),
    territories: newTerritories,
  };

  for (const done of cRes.completed) {
    nextState = addLog(
      nextState,
      `AUFTRAG ERFÜLLT (${p.name}): ${done.title} (+${formatMoney(done.rewardCash)}, +${done.rewardPoints} Pkt.)!`,
      'good'
    );
  }

  const esc = computeEscalation(nextState);
  const summary: TurnSummaryData = {
    playerName: p.name,
    playerColor: p.color,
    monthLabel: formatDate(state.year, state.month),
    incomeProtection,
    incomeProperty,
    incomeSupplyChains,
    autoLaunderedClean,
    accountantBonus,
    incomeInvestment,
    incomeBankInterest,
    expenseWages,
    expenseSpecialists,
    expenseLoanInterest,
    fbiEndlessFine,
    netChange: cashDelta + incomeBankInterest,
    foreclosed,
    rankUp,
    escalationLabel: ESCALATION_LABELS[esc].label,
    headline: nextState.worldEffect,
  };

  return { state: nextState, summary };
}

export function advanceWorldEvents(state: GameState): GameState {
  const roads = getRoadTiles();
  const nextEffect = pickWorldEffect();
  const topRankLvl = state.players.reduce((m, pl) => Math.max(m, getRank(pl.points).level), 0);
  const rotatedBoard = generateBarJobBoard(
    topRankLvl,
    state.barJobBag ?? [],
    state.lastBarJobId ?? null,
    state.round * 13 + state.month
  );
  let next: GameState = {
    ...state,
    worldEffect: nextEffect,
    market: generateMarketPrices(nextEffect, state.market),
    barJobBoard: rotatedBoard.offers,
    barJobBag: rotatedBoard.nextBag,
    lastBarJobId: rotatedBoard.nextLastId,
  };

  // Diplomatie-Waffenstillstände runterzählen
  const nextRel: Record<string, RelationEntry> = {};
  for (const [k, rel] of Object.entries(next.relations ?? {})) {
    if (rel.status === 'truce' && rel.truceTurns > 1) {
      nextRel[k] = { ...rel, truceTurns: rel.truceTurns - 1 };
    } else if (rel.status === 'truce') {
      nextRel[k] = { status: 'neutral', truceTurns: 0, tension: 25 };
    } else {
      nextRel[k] = rel;
    }
  }
  next.relations = nextRel;

  next.escalation = computeEscalation(next);

  // Polizei-Streife bewegen (Eskalation macht sie zielstrebiger)
  const chaseSteps = next.escalation >= 3 ? 3 : 2;
  const wantedTarget = [...next.players]
    .filter((p) => p.alive && p.jailTurns === 0 && p.wanted >= (next.escalation >= 3 ? 18 : 25))
    .sort((a, b) => b.wanted - a.wanted)[0];

  if (wantedTarget) {
    const path = findPath(next.police.x, next.police.y, wantedTarget.x, wantedTarget.y);
    if (path && path.length > 0) {
      const step = path[Math.min(chaseSteps, path.length - 1)];
      if (CHICAGO_GRID[step.y][step.x].kind === 'road') {
        next.police = { ...next.police, x: step.x, y: step.y };
      }
    }
  } else {
    const pick = roads[randInt(0, roads.length - 1)];
    next.police = { ...next.police, x: pick.x, y: pick.y };
  }

  // Temporäre Polizei-Straßensperre bei Großrazzia oder Eskalation >= 3
  if (nextEffect.policeBoost || (next.escalation >= 3 && Math.random() < 0.4)) {
    const pick = roads[randInt(0, roads.length - 1)];
    next.roadblock = { x: pick.x, y: pick.y, active: true, turnsLeft: 2 };
    next = addLog(
      next,
      `POLIZEI-SPERRE auf Straße ${pick.x + 1}/${pick.y + 1} errichtet!`,
      'warn'
    );
  } else if (next.roadblock?.active) {
    const left = (next.roadblock.turnsLeft ?? 1) - 1;
    next.roadblock = left > 0 ? { ...next.roadblock, turnsLeft: left } : { x: 0, y: 0, active: false, turnsLeft: 0 };
  }

  // Geldtransporter spawnen / bewegen
  if (next.armoredCar.active) {
    const turnsLeft = (next.armoredCar.turnsLeft ?? 1) - 1;
    if (turnsLeft <= 0) {
      next.armoredCar = { x: 0, y: 0, active: false, loot: 0, turnsLeft: 0 };
      next = addLog(next, 'Der Geldtransporter hat Chicago verlassen.', 'info');
    } else {
      const pick = roads[randInt(0, roads.length - 1)];
      next.armoredCar = { ...next.armoredCar, x: pick.x, y: pick.y, turnsLeft };
    }
  } else if (next.round >= 3 && Math.random() < 0.28) {
    const pick = roads[randInt(0, roads.length - 1)];
    const loot = randInt(5200, 9800);
    next.armoredCar = { x: pick.x, y: pick.y, active: true, loot, turnsLeft: 3 };
    next = addLog(
      next,
      `EXTRA-BLATT: Geldtransporter (${formatMoney(loot)}) in Chicago gesichtet!`,
      'warn'
    );
  }

  return next;
}

// --- Interaktive Zufallsereignisse am Monatsstart ---
export function rollRandomEvent(state: GameState, player: Player): RandomEventState | null {
  if (state.round <= 1 || player.jailTurns > 0) return null;
  const scannerReduce = hasUpgrade(player, 'scanner') ? 0.1 : 0;
  const chance = Math.min(0.62, 0.36 + state.escalation * 0.05 - scannerReduce);
  if (Math.random() > chance) return null;

  const events: RandomEventState[] = [
    {
      id: 'smuggler_wreck',
      kicker: 'LAKE MICHIGAN · NACHTFUND',
      title: 'Gekentertes Schmuggler-Boot',
      description:
        'Am Pier treiben herrenlose Kisten eines kanadischen Schmugglers. Die Küstenwache sucht bereits mit Scheinwerfern.',
      choices: [
        { id: 'grab', label: 'Kisten schnell bergen', hint: 'Gratis Whisky/Zigarren · +10% Fahndung' },
        { id: 'tip_cops', label: 'Tipp anonym an Polizei', hint: '-12% Fahndung · +$180 Belohnung' },
        { id: 'ignore', label: 'Weitergehen', hint: 'Kein Risiko' },
      ],
    },
    {
      id: 'corrupt_customs',
      kicker: 'HAFEN-KONTAKT · DEAL',
      title: 'Korrupter Zollbeamter',
      description:
        'Ein Zöllner bietet dir beschlagnahmte Luxus-Seide unter der Hand an — aber nur jetzt und bar auf die Kralle.',
      choices: [
        { id: 'buy_lot', label: 'Posten kaufen ($320)', hint: '+3 Schmuggel-Seide & +60 Pkt.', minCash: 320 },
        { id: 'rob_him', label: 'Ihn einschüchtern', hint: '55% Gratis-Ware, sonst +18% Fahndung' },
        { id: 'decline', label: 'Ablehnen', hint: 'Kein Risiko' },
      ],
    },
    {
      id: 'informant',
      kicker: 'UNTERWELT-GERÜCHT',
      title: 'Nervöser Spitzel im Viertel',
      description:
        'Einer deiner Kontaktmänner wurde gesehen, wie er mit Detective O’Malley sprach.',
      choices: [
        { id: 'pay_off', label: 'Schweigegeld zahlen ($280)', hint: '-15% Fahndung · sicher', minCash: 280 },
        { id: 'scare', label: 'Bande zum „Gespräch“ schicken', hint: 'Gratis · abhängig von Kampfkraft' },
        { id: 'ignore', label: 'Ignorieren', hint: '+14% Fahndung' },
      ],
    },
    {
      id: 'tax_audit',
      kicker: 'STEUERFAHNDUNG CHICAGO',
      title: 'Beamter prüft deine Bücher',
      description:
        'Das Finanzamt interessiert sich plötzlich für deinen plötzlichen Wohlstand. Die Zeit von Al Capone lässt grüßen!',
      choices: [
        {
          id: 'bribe_tax',
          label: 'Umschlag zuschieben ($350)',
          hint: 'Akte geschlossen · +40 Pkt.',
          minCash: 350,
        },
        {
          id: 'accountant',
          label: 'Scheinfirma vorlegen',
          hint: hasSpecialist(player, 'accountant') ? '100% Erfolg (Buchhalter!)' : '50% Chance, sonst -$500 Strafe',
        },
      ],
    },
    {
      id: 'street_crate',
      kicker: 'HINTERHOF · GELEGENHEIT',
      title: 'Verlassene Munitionskiste',
      description:
        'Nach einer Schießerei zweier kleiner Gangs liegt eine Kiste mit Dynamit & Bargeld in einer Seitengasse.',
      choices: [
        { id: 'loot', label: 'Kiste plündern', hint: '+1 Dynamit & Cash · kleines Risiko (-HP)' },
        { id: 'sell_loc', label: 'Fundort an Waffen-Joe melden', hint: 'Sicher +$260 & +45 Pkt.' },
      ],
    },
    {
      id: 'speakeasy_party',
      kicker: 'HIGH SOCIETY · INVITE',
      title: 'Geheime Party eines Senators',
      description:
        'Du wurdest in eine illegale Flüsterkneipe eingeladen. Gute Kontakte kosten Geld, bringen aber mächtig Respekt.',
      choices: [
        { id: 'sponsor', label: 'Runde Champagner ($400)', hint: '+220 Punkte & -10% Fahndung', minCash: 400 },
        { id: 'network', label: 'Nur Kontakte knüpfen', hint: '+80 Punkte gratis' },
      ],
    },
  ];

  return events[randInt(0, events.length - 1)];
}

export function resolveRandomEventChoice(
  state: GameState,
  choiceId: string
): GameState {
  if (!state.activeEvent) return state;
  const ev = { ...state.activeEvent };
  let p = { ...state.players[state.currentPlayerIndex] };
  const space = Math.max(0, getMaxCargo(p) - getTotalGoods(p));
  let text = '';
  let tone: 'good' | 'bad' | 'info' = 'info';

  if (ev.id === 'smuggler_wreck') {
    if (choiceId === 'grab') {
      const gained = Math.min(space, randInt(2, 4));
      if (gained > 0) {
        p.goods = { ...p.goods, whisky: (p.goods.whisky ?? 0) + gained };
        p.booze = p.goods.whisky;
        p.wanted = Math.min(100, p.wanted + 10);
        p.points += 65;
        text = `Starke Beute! ${gained} Fass Whisky geborgen (+65 Pkt., +10% Fahndung).`;
        tone = 'good';
      } else {
        p.cash += 210;
        p.wanted = Math.min(100, p.wanted + 6);
        text = 'Laderaum voll — du verkaufst den Fundort direkt für $210!';
        tone = 'good';
      }
    } else if (choiceId === 'tip_cops') {
      p.cash += 180;
      p.wanted = Math.max(0, p.wanted - 12);
      text = 'Die Polizei bedankt sich diskret: +$180 und -12% Fahndung.';
      tone = 'good';
    } else {
      text = 'Du verschwindest unauffällig im Nebel.';
    }
  } else if (ev.id === 'corrupt_customs') {
    if (choiceId === 'buy_lot' && p.cash >= 320) {
      p.cash -= 320;
      const qty = Math.max(1, Math.min(3, space));
      p.goods = { ...p.goods, silk: (p.goods.silk ?? 0) + qty };
      p.points += 60;
      text = `Deal perfekt! +${qty} Ballen Schmuggel-Seide erhalten (+60 Pkt.).`;
      tone = 'good';
    } else if (choiceId === 'rob_him') {
      if (Math.random() < 0.55) {
        const qty = Math.min(2, space);
        p.goods = { ...p.goods, silk: (p.goods.silk ?? 0) + qty };
        p.cash += qty === 0 ? 300 : 120;
        p.points += 95;
        p.wanted = Math.min(100, p.wanted + 8);
        text = `Eingeschüchtert! +${qty} Seide und Cash erbeutet.`;
        tone = 'good';
      } else {
        p.wanted = Math.min(100, p.wanted + 18);
        text = 'Der Zöllner schlägt Alarm! +18% Fahndung.';
        tone = 'bad';
      }
    } else {
      text = 'Kein Deal heute.';
    }
  } else if (ev.id === 'informant') {
    if (choiceId === 'pay_off' && p.cash >= 280) {
      p.cash -= 280;
      p.wanted = Math.max(0, p.wanted - 15);
      text = 'Der Spitzel nimmt das Geld und verlässt Chicago (-15% Fahndung).';
      tone = 'good';
    } else if (choiceId === 'scare') {
      if (getCombatPower(p) >= 22 || Math.random() < 0.5) {
        p.wanted = Math.max(0, p.wanted - 12);
        p.points += 85;
        text = 'Der Spitzel zieht seine Aussage zurück! (-12% Fahndung, +85 Pkt.)';
        tone = 'good';
      } else {
        p.wanted = Math.min(100, p.wanted + 16);
        p.hp = Math.max(15, p.hp - 12);
        text = 'Falle! Zivilfahnder waren dabei (-12 HP, +16% Fahndung).';
        tone = 'bad';
      }
    } else {
      p.wanted = Math.min(100, p.wanted + 14);
      text = 'Der Spitzel plaudert aus (+14% Fahndung).';
      tone = 'bad';
    }
  } else if (ev.id === 'tax_audit') {
    if (choiceId === 'bribe_tax' && p.cash >= 350) {
      p.cash -= 350;
      p.points += 40;
      text = 'Der Prüfer lächelt: „Alles tadellos!“ (+40 Pkt.)';
      tone = 'good';
    } else {
      if (hasSpecialist(p, 'accountant') || Math.random() < 0.5) {
        p.points += 75;
        text = 'Die Scheinfirma hält stand — kein Cent nachgezahlt (+75 Pkt.)!';
        tone = 'good';
      } else {
        const fine = Math.min(p.cash, 500);
        p.cash -= fine;
        p.wanted = Math.min(100, p.wanted + 10);
        text = `Nachzahlung fällig! -${formatMoney(fine)} & +10% Fahndung.`;
        tone = 'bad';
      }
    }
  } else if (ev.id === 'street_crate') {
    if (choiceId === 'loot') {
      const cash = randInt(160, 380);
      p.cash += cash;
      p.dynamite = Math.min(5, p.dynamite + 1);
      p.points += 70;
      if (Math.random() < 0.35) {
        p.hp = Math.max(15, p.hp - 14);
        text = `Beute: +${formatMoney(cash)} & +1 Dynamit, aber ein Streifschuss (-14 HP)!`;
        tone = 'info';
      } else {
        text = `Volltreffer! +${formatMoney(cash)} & +1 Dynamit eingesteckt!`;
        tone = 'good';
      }
    } else {
      p.cash += 260;
      p.points += 45;
      text = 'Waffen-Joe zahlt $260 Finderlohn (+45 Pkt.).';
      tone = 'good';
    }
  } else if (ev.id === 'speakeasy_party') {
    if (choiceId === 'sponsor' && p.cash >= 400) {
      p.cash -= 400;
      p.points += 220;
      p.wanted = Math.max(0, p.wanted - 10);
      text = 'Legendärer Abend! Der Senator merkt sich deinen Namen (+220 Pkt., -10% Fahndung).';
      tone = 'good';
    } else {
      p.points += 80;
      text = 'Wertvolle Kontakte geknüpft (+80 Pkt.).';
      tone = 'good';
    }
  }

  ev.resolvedText = text;
  ev.resolvedTone = tone;

  let next: GameState = {
    ...state,
    players: state.players.map((pl, i) => (i === state.currentPlayerIndex ? p : pl)),
    activeEvent: ev,
  };
  next = addLog(next, `EREIGNIS (${p.name}): ${text}`, tone);
  return next;
}

// --- Aktiver KI-Zug (inkl. möglicher Revierangriffe auf menschliche Spieler!) ---
export function executeAITurn(state: GameState, playerIndex: number): GameState {
  let next = { ...state };
  const p = { ...next.players[playerIndex] };

  if (!p.alive) return next;
  if (p.jailTurns > 0) {
    return addLog(next, `${p.name} sitzt im Gefängnis (noch ${p.jailTurns} Mon.).`, 'info');
  }

  const rank = getRank(p.points);
  const diffMult = state.difficulty === 'hard' ? 1.25 : 1.0;

  // 1. Waffe aufrüsten
  const curWeaponIdx = WEAPONS.findIndex((w) => w.id === p.weaponId);
  const nextWeapon = WEAPONS[curWeaponIdx + 1];
  if (nextWeapon && rank.level >= nextWeapon.minRank && p.cash >= nextWeapon.price + 200) {
    p.cash -= nextWeapon.price;
    p.weaponId = nextWeapon.id;
    p.x = LOCATIONS.weapons.x;
    p.y = LOCATIONS.weapons.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} besorgt sich bei Waffen-Joe: ${nextWeapon.name}.`, 'warn');
  }

  // 2. Auto kaufen
  if (!p.carId && p.cash >= CARS[0].price + 250) {
    p.cash -= CARS[0].price;
    p.carId = CARS[0].id;
    p.x = LOCATIONS.garage.x;
    p.y = LOCATIONS.garage.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} kauft einen ${CARS[0].name}.`, 'info');
  }

  // 3. Gangster anheuern
  if (rank.level >= 1 && p.gangCount < 7 && p.cash >= 1000) {
    p.cash -= 350;
    p.gangCount += 1;
    p.gangPower += 10;
    p.gangWages += 90;
    p.x = LOCATIONS.pub_angel.x;
    p.y = LOCATIONS.pub_angel.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} heuert einen Gangster im Blauen Engel an.`, 'info');
  }

  // 4. AKTIVER BANDENKRIEG: Menschliches Schutzgeld-Gebiet angreifen (ab Eskalation 2)
  const humanTerritories = Object.entries(next.territories).filter(([, terr]) => {
    if (!terr || terr.type !== 'protection') return false;
    const owner = next.players.find((pl) => pl.id === terr.ownerId);
    if (!owner || owner.isAI || !owner.alive || owner.jailTurns > 0) return false;
    const rel = getRelation(next.relations, p.id, owner.id);
    return rel.status !== 'truce';
  });

  if (
    !next.activeTurfAttack &&
    humanTerritories.length > 0 &&
    next.round >= 5 &&
    Math.random() < 0.14 + next.escalation * 0.06
  ) {
    const [locIdRaw, terr] = humanTerritories[randInt(0, humanTerritories.length - 1)];
    const locId = locIdRaw as LocationId;
    const victim = next.players.find((pl) => pl.id === terr!.ownerId)!;
    const scannerBlocks = hasUpgrade(victim, 'scanner') && Math.random() < 0.35;
    if (!scannerBlocks) {
      p.x = LOCATIONS[locId].x;
      p.y = LOCATIONS[locId].y;
      next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
      next.relations = setRelation(next.relations, p.id, victim.id, {
        status: 'war',
        truceTurns: 0,
        tension: 90,
      });
      next.activeTurfAttack = {
        attackerId: p.id,
        attackerName: p.name,
        attackerColor: p.color,
        locationId: locId,
        enemyHp: 58 + Math.min(85, p.gangPower + rank.level * 8),
        enemyPower: 16 + Math.min(34, Math.round(p.gangPower * 0.45) + rank.level * 3),
      };
      return addLog(
        next,
        `ALARM! ${p.name} greift dein Revier (${LOCATIONS[locId].shortName}) an!`,
        'bad'
      );
    }
  }

  // 5. Freies Schutzgeld-Gebiet übernehmen
  const freeExtort = LOCATION_LIST.filter((l) => l.extortable && !next.territories[l.id]);
  if (freeExtort.length > 0 && rank.level >= 2 && Math.random() < 0.45) {
    const target = freeExtort[randInt(0, freeExtort.length - 1)];
    p.x = target.x;
    p.y = target.y;
    if (Math.random() < 0.65) {
      next.territories = {
        ...next.territories,
        [target.id]: {
          ownerId: p.id,
          type: 'protection',
          income: target.baseProtectionIncome ?? 350,
        },
      };
      p.points += 140;
      p.wanted = Math.min(100, p.wanted + 12);
      p.crimesCommitted += 1;
      next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
      return addLog(next, `${p.name} kassiert nun Schutzgeld bei ${target.shortName}!`, 'warn');
    }
  }

  // 6. Standard-Aktion (Schmuggel / Einbruch / Untertauchen)
  const roll = Math.random();
  if (roll < 0.55) {
    const gain = Math.round(randInt(160, 420 + rank.level * 130) * diffMult);
    const pts = Math.round(randInt(55, 115 + rank.level * 22) * diffMult);
    p.cash += gain;
    p.points += pts;
    p.wanted = Math.min(100, p.wanted + randInt(4, 11));
    p.crimesCommitted += 1;
    const spot = [LOCATIONS.station, LOCATIONS.subway, LOCATIONS.harbor_bar, LOCATIONS.shops][randInt(0, 3)];
    p.x = spot.x;
    p.y = spot.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} macht Geschäfte bei ${spot.shortName} (+${pts} Pkt.).`, 'info');
  } else if (roll < 0.8 && rank.level >= 4) {
    const gain = Math.round(randInt(650, 1400) * diffMult);
    p.cash += gain;
    p.points += Math.round(175 * diffMult);
    p.wanted = Math.min(100, p.wanted + 15);
    p.x = LOCATIONS.jeweler.x;
    p.y = LOCATIONS.jeweler.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} verübt einen Coup beim Juwelier!`, 'warn');
  } else {
    if (p.wanted > 45 && Math.random() < 0.45) {
      p.jailTurns = 2;
      p.wanted = Math.max(0, p.wanted - 20);
      p.x = LOCATIONS.police.x;
      p.y = LOCATIONS.police.y;
      next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
      return addLog(next, `${p.name} wurde von der Polizei verhaftet (2 Mon. Knast)!`, 'good');
    }
    p.wanted = Math.max(0, p.wanted - 14);
    p.x = LOCATIONS.hotel.x;
    p.y = LOCATIONS.hotel.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} taucht im Hotel Palace unter.`, 'info');
  }
}

// --- Abwärtskompatible Migration für alte Disketten-Saves ---
export function normalizeLoadedState(raw: GameState): GameState {
  const effect = raw.worldEffect ?? WORLD_EFFECTS[0];
  const market = raw.market?.goods ? raw.market : generateMarketPrices(effect);
  const players: Player[] = (raw.players ?? []).map((p, idx) => {
    const goods: Record<GoodId, number> = p.goods
      ? {
          whisky: p.goods.whisky ?? 0,
          cigars: p.goods.cigars ?? 0,
          silk: p.goods.silk ?? 0,
          morphine: p.goods.morphine ?? 0,
        }
      : { whisky: p.booze ?? 0, cigars: 0, silk: 0, morphine: 0 };
    const rank = getRank(p.points ?? 0);
    return {
      ...p,
      goods,
      booze: goods.whisky,
      fakeCashQuality: p.fakeCashQuality ?? 72,
      specialists: Array.isArray(p.specialists) ? p.specialists : [],
      upgrades: Array.isArray(p.upgrades) ? p.upgrades : [],
      contracts:
        Array.isArray(p.contracts) && p.contracts.length > 0
          ? p.contracts
          : [generateContract(rank.level, idx * 10 + 1), generateContract(rank.level, idx * 10 + 2)],
      contractsCompleted: p.contractsCompleted ?? 0,
      campaignChapter: p.campaignChapter ?? 1,
      campaignStats: {
        pubJobsDone: p.campaignStats?.pubJobsDone ?? 0,
        boatRunsWon: p.campaignStats?.boatRunsWon ?? 0,
        goodsTraded: p.campaignStats?.goodsTraded ?? 0,
        pressGradeBPlus: p.campaignStats?.pressGradeBPlus ?? 0,
        fakeLaundered: p.campaignStats?.fakeLaundered ?? 0,
        majorHeistsWon: p.campaignStats?.majorHeistsWon ?? 0,
        bossesDefeated: p.campaignStats?.bossesDefeated ?? 0,
      },
      activeBarJobs: Array.isArray(p.activeBarJobs) ? p.activeBarJobs : [],
      barTrust: p.barTrust ?? 0,
      barJobsCompleted: p.barJobsCompleted ?? 0,
    };
  });

  const topRank = players.reduce((m, pl) => Math.max(m, getRank(pl.points).level), 0);
  const hasBoard = Array.isArray(raw.barJobBoard) && raw.barJobBoard.length > 0;
  const fallbackBoard = hasBoard
    ? null
    : generateBarJobBoard(topRank, Array.isArray(raw.barJobBag) ? raw.barJobBag : [], raw.lastBarJobId ?? null, raw.round ?? 1);

  const normalized: GameState = {
    ...raw,
    scenarioId: raw.scenarioId ?? 'classic',
    endlessMode: Boolean(raw.endlessMode),
    endlessChoicePending: null,
    players,
    relations: raw.relations ?? {},
    roadblock: raw.roadblock ?? { x: 0, y: 0, active: false, turnsLeft: 0 },
    market,
    worldEffect: effect,
    escalation: raw.escalation ?? 1,
    activeLocation: null,
    activeCombat: null,
    activeCasino: false,
    activeCourt: null,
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
    activeShaftHeist: null,
    activeEvent: null,
    activeTurfAttack: null,
    turnSummary: null,
    pubJobDoneThisTurn: Boolean(raw.pubJobDoneThisTurn),
    pubJobBag: Array.isArray(raw.pubJobBag) ? raw.pubJobBag : [],
    lastPubJobKind: raw.lastPubJobKind ?? null,
    barJobBoard: fallbackBoard ? fallbackBoard.offers : raw.barJobBoard,
    barJobBag: fallbackBoard ? fallbackBoard.nextBag : Array.isArray(raw.barJobBag) ? raw.barJobBag : [],
    lastBarJobId: fallbackBoard ? fallbackBoard.nextLastId : raw.lastBarJobId ?? null,
    phase: 'PLAYING',
  };
  normalized.escalation = computeEscalation(normalized);
  return normalized;
}

// --- 1541 Disketten Save/Load (localStorage) ---

export function listSaveSlots(): Array<SaveSlotMeta | null> {
  return [1, 2, 3].map((slot) => {
    try {
      const raw = localStorage.getItem(`${SAVE_STORAGE_PREFIX}${slot}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { meta: SaveSlotMeta; state: GameState };
      return parsed.meta ?? null;
    } catch {
      return null;
    }
  });
}

export function saveGameToSlot(slot: number, state: GameState): boolean {
  try {
    const leader = [...state.players].sort((a, b) => b.points - a.points)[0];
    const cleanState: GameState = {
      ...state,
      activeLocation: null,
      activeCombat: null,
      activeCasino: false,
      activeCourt: null,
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
      activeEvent: null,
      activeTurfAttack: null,
      turnSummary: null,
      phase: 'PLAYING',
    };
    const meta: SaveSlotMeta = {
      slot,
      savedAt: new Date().toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      dateLabel: formatDate(state.year, state.month),
      round: state.round,
      leaderName: leader?.name ?? 'UNBEKANNT',
      leaderPoints: leader?.points ?? 0,
      playerCount: state.players.length,
    };
    localStorage.setItem(
      `${SAVE_STORAGE_PREFIX}${slot}`,
      JSON.stringify({ meta, state: cleanState })
    );
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromSlot(slot: number): GameState | null {
  try {
    const raw = localStorage.getItem(`${SAVE_STORAGE_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state: GameState };
    return parsed.state ? normalizeLoadedState(parsed.state) : null;
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slot: number): void {
  try {
    localStorage.removeItem(`${SAVE_STORAGE_PREFIX}${slot}`);
  } catch {
    // ignore
  }
}

export const LOAN_TERM_LABEL = `${LOAN_DEADLINE_ROUNDS} Runden`;
