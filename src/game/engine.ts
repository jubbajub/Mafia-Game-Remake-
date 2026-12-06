import {
  BANK_INTEREST_RATE,
  BASE_FOOT_CARGO,
  BASE_FOOT_MOVES,
  CARS,
  CHICAGO_GRID,
  HEADLINES,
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
  WEAPONS,
} from './constants';
import type {
  CarDef,
  GameConfig,
  GameState,
  LocationId,
  LogEntry,
  MarketPrices,
  Player,
  RankDef,
  SaveSlotMeta,
  TurnSummaryData,
  WeaponDef,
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

export function getMaxMoves(player: Player): number {
  const car = getCar(player.carId);
  if (car && player.carCondition > 15) {
    return car.moves;
  }
  return BASE_FOOT_MOVES;
}

export function getMaxCargo(player: Player): number {
  const car = getCar(player.carId);
  if (car && player.carCondition > 15) {
    return BASE_FOOT_CARGO + car.cargo;
  }
  return BASE_FOOT_CARGO;
}

export function getCombatPower(player: Player): number {
  const w = getWeapon(player.weaponId);
  const rank = getRank(player.points);
  const car = getCar(player.carId);
  const carArmor = car && player.carCondition > 20 ? Math.round(car.armor * 0.35) : 0;
  const vestBonus = player.armorVest ? 14 : 0;
  const gangWeaponBonus = Math.min(player.gangCount, player.gangWeapons) * 8;
  return w.power + player.gangPower + gangWeaponBonus + Math.round(rank.respectBonus * 0.35) + carArmor + vestBonus;
}

export function generateMarketPrices(): MarketPrices {
  const harborBuy = randInt(55, 115);
  const stationBuy = randInt(75, 140);
  const pubSell = Math.max(harborBuy + 45, randInt(135, 235));
  const casinoSell = Math.max(stationBuy + 55, randInt(165, 285));
  return { harborBuy, stationBuy, pubSell, casinoSell };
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
      // Gebäude nur als Ziel betreten, nicht quer durchlaufen (außer Start)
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

  const startCash = config.difficulty === 'hard' ? 180 : 300;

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
      movesLeft: BASE_FOOT_MOVES,
      cash: startCash,
      fakeCash: 0,
      bankBalance: 0,
      loanAmount: 0,
      loanRoundsLeft: 0,
      loanInvestment: 0,
      points: 0,
      hp: 100,
      maxHp: 100,
      wanted: 0,
      jailTurns: 0,
      weaponId: 'fists',
      armorVest: false,
      dynamite: 0,
      carId: null,
      carCondition: 100,
      booze: 0,
      gangCount: 0,
      gangPower: 0,
      gangWages: 0,
      gangWeapons: 0,
      robbedArmoredCar: false,
      eliminatedMayor: false,
      crimesCommitted: 0,
      shootoutsWon: 0,
      alive: true,
    };
  });

  const initialLog: LogEntry = {
    id: 1,
    date: 'JAN 1925',
    text: 'Willkommen in Chicago, 1925. Frisch aus dem Knast mit $' + startCash + ' in der Tasche. Steige zum Chef der Unterwelt auf!',
    tone: 'news',
  };

  return {
    phase: 'PLAYING',
    round: 1,
    year: 1925,
    month: 1,
    endYear: config.endYear,
    difficulty: config.difficulty,
    currentPlayerIndex: 0,
    players,
    territories: {},
    police: { x: 5, y: 2, active: true },
    armoredCar: { x: 0, y: 0, active: false, loot: 0, turnsLeft: 0 },
    market: generateMarketPrices(),
    logs: [initialLog],
    nextLogId: 2,
    activeLocation: null,
    activeCombat: null,
    activeCasino: false,
    activeCourt: null,
    turnSummary: null,
    winnerId: null,
    winReason: null,
    actionsTakenThisTurn: 0,
  };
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
    logs: [entry, ...state.logs].slice(0, 60),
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
  return (
    player.cash +
    player.bankBalance +
    player.loanInvestment -
    player.loanAmount +
    (car ? Math.round(car.price * 0.6) : 0) +
    Math.round(weapon.price * 0.5) +
    player.booze * state.market.pubSell +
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

  // Klassische C64-Mafia Siegbedingung: Rang Chef d. Unterwelt + Geldtransporter + Bürgermeister
  for (const p of alivePlayers) {
    const rank = getRank(p.points);
    if (rank.level >= 9 && p.robbedArmoredCar && p.eliminatedMayor) {
      return {
        winnerId: p.id,
        reason: `${p.name} ist CHEF DER UNTERWELT, hat den Geldtransporter geknackt und den Bürgermeister beseitigt!`,
      };
    }
  }

  // Zeitlimit erreicht
  if (state.endYear !== null && state.year >= state.endYear && state.month === 1 && state.currentPlayerIndex === 0 && state.round > 1) {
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
  const p = { ...state.players[playerIndex] };
  const prevRank = getRank(p.points);
  let incomeProtection = 0;
  let incomeProperty = 0;

  for (const terr of Object.values(state.territories)) {
    if (terr && terr.ownerId === p.id) {
      if (terr.type === 'protection') incomeProtection += terr.income;
      if (terr.type === 'owned') incomeProperty += terr.income;
    }
  }

  const incomeInvestment = Math.round(p.loanInvestment * INVESTMENT_INTEREST_RATE);
  const incomeBankInterest = Math.round(p.bankBalance * BANK_INTEREST_RATE);
  p.bankBalance += incomeBankInterest;

  const expenseWages = p.gangWages;
  let expenseLoanInterest = 0;
  let foreclosed = false;

  if (p.loanAmount > 0) {
    expenseLoanInterest = Math.round(p.loanAmount * LOAN_INTEREST_RATE);
    p.loanAmount += expenseLoanInterest;
    p.loanRoundsLeft -= 1;
  }

  const cashDelta = incomeProtection + incomeProperty + incomeInvestment - expenseWages;
  p.cash += cashDelta;

  // Wenn Gagen nicht bezahlt werden können -> Bande desertiert teilweise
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
  }

  // 6-Runden-Pfändung (Original C64-Regel!)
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
      // Pfändung aller Besitztümer!
      foreclosed = true;
      p.cash = 50;
      p.bankBalance = 0;
      p.loanInvestment = 0;
      p.carId = null;
      p.booze = 0;
      p.gangCount = 0;
      p.gangPower = 0;
      p.gangWages = 0;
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

  // Fahndung sinkt leicht pro Monat
  if (p.wanted > 0) {
    p.wanted = Math.max(0, p.wanted - (state.difficulty === 'hard' ? 2 : 4));
  }

  // Gefängniszeit abbauen
  if (p.jailTurns > 0) {
    p.jailTurns = Math.max(0, p.jailTurns - 1);
  }

  // Punkte-Bonus für Imperium
  if (incomeProtection + incomeProperty > 0) {
    p.points += Math.round((incomeProtection + incomeProperty) / 180);
  }

  p.movesLeft = p.jailTurns > 0 ? 0 : getMaxMoves(p);

  const newRank = getRank(p.points);
  const rankUp = newRank.level > prevRank.level ? newRank.title : undefined;

  const headline = HEADLINES[randInt(0, HEADLINES.length - 1)];
  const players = state.players.map((pl, i) => (i === playerIndex ? p : pl));

  const summary: TurnSummaryData = {
    playerName: p.name,
    playerColor: p.color,
    monthLabel: formatDate(state.year, state.month),
    incomeProtection,
    incomeProperty,
    incomeInvestment,
    incomeBankInterest,
    expenseWages,
    expenseLoanInterest,
    netChange: cashDelta + incomeBankInterest,
    foreclosed,
    rankUp,
    headline,
  };

  return {
    state: {
      ...state,
      players,
      territories: newTerritories,
    },
    summary,
  };
}

export function advanceWorldEvents(state: GameState): GameState {
  const roads = getRoadTiles();
  let next = { ...state };

  // Polizei-Streife bewegen (jagt den meistgesuchten Spieler auf der Karte)
  const wantedTarget = [...next.players]
    .filter((p) => p.alive && p.jailTurns === 0 && p.wanted >= 25)
    .sort((a, b) => b.wanted - a.wanted)[0];

  if (wantedTarget) {
    const path = findPath(next.police.x, next.police.y, wantedTarget.x, wantedTarget.y);
    if (path && path.length > 0) {
      const step = path[Math.min(2, path.length - 1)];
      if (CHICAGO_GRID[step.y][step.x].kind === 'road') {
        next.police = { ...next.police, x: step.x, y: step.y };
      }
    }
  } else {
    const pick = roads[randInt(0, roads.length - 1)];
    next.police = { ...next.police, x: pick.x, y: pick.y };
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
  } else if (next.round >= 4 && Math.random() < 0.24) {
    const pick = roads[randInt(0, roads.length - 1)];
    const loot = randInt(4800, 9500);
    next.armoredCar = {
      x: pick.x,
      y: pick.y,
      active: true,
      loot,
      turnsLeft: 3,
    };
    next = addLog(
      next,
      `EXTRA-BLATT: Geldtransporter (${formatMoney(loot)}) in Chicago gesichtet!`,
      'warn'
    );
  }

  // Neue Schwarzmarkt-Preise
  next.market = generateMarketPrices();
  return next;
}

// Schneller, realistischer KI-Zug für rivalisierende Mafia-Bosse
export function executeAITurn(state: GameState, playerIndex: number): GameState {
  let next = { ...state };
  const p = { ...next.players[playerIndex] };

  if (!p.alive) return next;
  if (p.jailTurns > 0) {
    next = addLog(next, `${p.name} sitzt im Gefängnis (noch ${p.jailTurns} Mon.).`, 'info');
    return next;
  }

  const rank = getRank(p.points);
  const diffMult = state.difficulty === 'hard' ? 1.25 : 1.0;

  // KI kauft besseres Equipment wenn genug Geld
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

  // KI kauft erstes Auto
  if (!p.carId && p.cash >= CARS[0].price + 250) {
    p.cash -= CARS[0].price;
    p.carId = CARS[0].id;
    p.x = LOCATIONS.garage.x;
    p.y = LOCATIONS.garage.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} kauft einen ${CARS[0].name}.`, 'info');
  }

  // KI heuert Gangster an
  if (rank.level >= 1 && p.gangCount < 6 && p.cash >= 1100) {
    p.cash -= 350;
    p.gangCount += 1;
    p.gangPower += 10;
    p.gangWages += 90;
    p.x = LOCATIONS.pub_angel.x;
    p.y = LOCATIONS.pub_angel.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} heuert einen neuen Gangster im Blauen Engel an.`, 'info');
  }

  // KI investiert beim Kredit-Hai
  if (p.cash >= 2600 && Math.random() < 0.4) {
    const inv = 1500;
    p.cash -= inv;
    p.loanInvestment += inv;
    p.x = LOCATIONS.loanshark.x;
    p.y = LOCATIONS.loanshark.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} legt Geld beim Kredit-Hai an.`, 'info');
  }

  // KI versucht freies Schutzgeld-Gebiet zu übernehmen
  const freeExtort = LOCATION_LIST.filter(
    (l) => l.extortable && !next.territories[l.id]
  );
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

  // Sonst: KI zieht auf ein Verbrechen / Schmuggel los
  const roll = Math.random();
  if (roll < 0.5) {
    const gain = Math.round(randInt(160, 420 + rank.level * 140) * diffMult);
    const pts = Math.round(randInt(55, 115 + rank.level * 25) * diffMult);
    p.cash += gain;
    p.points += pts;
    p.wanted = Math.min(100, p.wanted + randInt(4, 11));
    p.crimesCommitted += 1;
    const spot = [LOCATIONS.station, LOCATIONS.subway, LOCATIONS.harbor_bar, LOCATIONS.shops][randInt(0, 3)];
    p.x = spot.x;
    p.y = spot.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} macht Beute bei ${spot.shortName} (+${pts} Pkt.).`, 'info');
  } else if (roll < 0.78 && rank.level >= 4) {
    const gain = Math.round(randInt(650, 1450) * diffMult);
    p.cash += gain;
    p.points += Math.round(180 * diffMult);
    p.wanted = Math.min(100, p.wanted + 16);
    p.x = LOCATIONS.jeweler.x;
    p.y = LOCATIONS.jeweler.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} verübt einen Coup beim Juwelier!`, 'warn');
  } else {
    // Polizei schnappt KI kurz
    p.wanted = Math.max(0, p.wanted - 18);
    if (p.wanted > 45 && Math.random() < 0.45) {
      p.jailTurns = 2;
      p.x = LOCATIONS.police.x;
      p.y = LOCATIONS.police.y;
      next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
      return addLog(next, `${p.name} wurde von der Polizei verhaftet (2 Mon. Knast)!`, 'good');
    }
    p.x = LOCATIONS.hotel.x;
    p.y = LOCATIONS.hotel.y;
    next.players = next.players.map((pl, i) => (i === playerIndex ? p : pl));
    return addLog(next, `${p.name} taucht im Hotel Palace unter.`, 'info');
  }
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
    return parsed.state ?? null;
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
