export type GamePhase =
  | 'BOOT'
  | 'TITLE'
  | 'PLAYING'
  | 'TURN_SUMMARY'
  | 'GAME_OVER';

export type Difficulty = 'normal' | 'hard';

export type LocationId =
  | 'bank'
  | 'loanshark'
  | 'weapons'
  | 'garage'
  | 'pub_angel'
  | 'harbor_bar'
  | 'station'
  | 'subway'
  | 'forger'
  | 'casino'
  | 'hotel'
  | 'shops'
  | 'jeweler'
  | 'police'
  | 'hospital'
  | 'cityhall';

export type TileKind = 'road' | 'building' | 'park' | 'water' | 'rail' | 'block';

export interface MapTile {
  x: number;
  y: number;
  kind: TileKind;
  locationId?: LocationId;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  shortName: string;
  subtitle: string;
  x: number;
  y: number;
  color: string;
  accent: string;
  hotkey: string;
  extortable?: boolean;
  baseProtectionIncome?: number;
  buyable?: boolean;
  buyPrice?: number;
  propertyIncome?: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  price: number;
  power: number;
  minRank: number;
  desc: string;
}

export interface CarDef {
  id: string;
  name: string;
  price: number;
  moves: number;
  cargo: number;
  armor: number;
  desc: string;
}

export interface GangRoleDef {
  id: string;
  name: string;
  hireCost: number;
  monthlyWage: number;
  power: number;
  minRank: number;
  desc: string;
}

export interface RankDef {
  level: number;
  title: string;
  minPoints: number;
  respectBonus: number;
}

export interface Player {
  id: number;
  name: string;
  isAI: boolean;
  color: string;
  colorName: string;
  x: number;
  y: number;
  movesLeft: number;
  cash: number;
  fakeCash: number; // Blüten
  bankBalance: number;
  loanAmount: number;
  loanRoundsLeft: number; // 6-Runden-Pfändungsfrist wie im Original
  loanInvestment: number; // Geld im Kreditgeschäft angelegt (passives Einkommen)
  points: number;
  hp: number;
  maxHp: number;
  wanted: number; // 0..100
  jailTurns: number;
  weaponId: string;
  armorVest: boolean;
  dynamite: number;
  carId: string | null;
  carCondition: number; // 0..100
  booze: number; // Alkohol-Fässer
  gangCount: number;
  gangPower: number;
  gangWages: number;
  gangWeapons: number; // zusätzliche Waffen für Bande
  robbedArmoredCar: boolean;
  eliminatedMayor: boolean;
  crimesCommitted: number;
  shootoutsWon: number;
  alive: boolean;
  eliminatedReason?: string;
}

export interface TerritoryControl {
  ownerId: number;
  type: 'protection' | 'owned';
  income: number;
}

export interface MovingEntity {
  x: number;
  y: number;
  active: boolean;
  loot?: number;
  turnsLeft?: number;
}

export interface LogEntry {
  id: number;
  date: string;
  text: string;
  tone: 'info' | 'good' | 'bad' | 'warn' | 'news';
}

export interface CombatEnemy {
  name: string;
  type: 'police' | 'guard' | 'rival' | 'mayor' | 'armored';
  hp: number;
  maxHp: number;
  power: number;
  count: number;
  rivalPlayerId?: number;
  rewardCash: number;
  rewardPoints: number;
  wantedGain: number;
  locationId?: LocationId;
  onWinAction?:
    | 'bank_heist'
    | 'jeweler_heist'
    | 'train_heist'
    | 'armored_heist'
    | 'mayor_hit'
    | 'extort_takeover'
    | 'police_escape'
    | 'rival_duel';
}

export interface CombatState {
  enemy: CombatEnemy;
  playerCover: boolean;
  round: number;
  log: string[];
  finished: boolean;
  outcome?: 'win' | 'fled' | 'arrested' | 'dead';
  lootWon?: number;
  pointsWon?: number;
}

export interface CourtState {
  playerId: number;
  charge: string;
  bailCost: number;
  lawyerCost: number;
  bribeCost: number;
  baseSentence: number;
  resolved: boolean;
  resultText?: string;
  finePaid?: number;
  sentence?: number;
}

export interface TurnSummaryData {
  playerName: string;
  playerColor: string;
  monthLabel: string;
  incomeProtection: number;
  incomeProperty: number;
  incomeInvestment: number;
  incomeBankInterest: number;
  expenseWages: number;
  expenseLoanInterest: number;
  netChange: number;
  foreclosed: boolean;
  rankUp?: string;
  headline: {
    title: string;
    body: string;
  };
}

export interface MarketPrices {
  harborBuy: number;
  stationBuy: number;
  pubSell: number;
  casinoSell: number;
}

export interface GameConfig {
  players: Array<{ name: string; isAI: boolean }>;
  endYear: number | null; // null = Open-End bis Siegbedingung
  difficulty: Difficulty;
}

export interface GameState {
  phase: GamePhase;
  round: number; // 1 = Jan 1925
  year: number;
  month: number; // 1..12
  endYear: number | null;
  difficulty: Difficulty;
  currentPlayerIndex: number;
  players: Player[];
  territories: Partial<Record<LocationId, TerritoryControl>>;
  police: MovingEntity;
  armoredCar: MovingEntity;
  market: MarketPrices;
  logs: LogEntry[];
  nextLogId: number;
  activeLocation: LocationId | null;
  activeCombat: CombatState | null;
  activeCasino: boolean;
  activeCourt: CourtState | null;
  turnSummary: TurnSummaryData | null;
  winnerId: number | null;
  winReason: string | null;
  actionsTakenThisTurn: number;
}

export interface SaveSlotMeta {
  slot: number;
  savedAt: string;
  dateLabel: string;
  round: number;
  leaderName: string;
  leaderPoints: number;
  playerCount: number;
}
