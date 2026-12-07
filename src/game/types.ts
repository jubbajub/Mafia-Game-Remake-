export type GamePhase =
  | 'BOOT'
  | 'TITLE'
  | 'PLAYING'
  | 'TURN_SUMMARY'
  | 'GAME_OVER';

export type Difficulty = 'normal' | 'hard';

export type TaskDifficulty = 'easy' | 'medium' | 'hard';

export type PubJobKind = 'pour' | 'password' | 'count';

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

export type GoodId = 'whisky' | 'cigars' | 'silk' | 'morphine';

export type PriceTrend = 'boom' | 'up' | 'flat' | 'down' | 'low';

export type SpecialistId = 'safecracker' | 'driver' | 'lawyer' | 'accountant';

export type HideoutUpgradeId = 'armory' | 'cellar' | 'scanner';

export type RelationStatus = 'neutral' | 'tense' | 'war' | 'truce';

export type HeistApproach = 'stealth' | 'brutal' | 'bribe';

export type HeistTarget = 'bank' | 'jeweler' | 'train' | 'armored' | 'car_theft';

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

export interface GoodDef {
  id: GoodId;
  name: string;
  shortName: string;
  unit: string;
  minBuy: number;
  maxBuy: number;
  minSell: number;
  maxSell: number;
  wantedPerUnit: number;
  pointsPerUnit: number;
  buyAt: LocationId[];
  sellAt: LocationId[];
  riskLabel: string;
}

export interface SpecialistDef {
  id: SpecialistId;
  name: string;
  nickname: string;
  hireCost: number;
  monthlyWage: number;
  minRank: number;
  effectText: string;
}

export interface HideoutUpgradeDef {
  id: HideoutUpgradeId;
  name: string;
  cost: number;
  effectText: string;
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

export type ContractKind =
  | 'sell_goods'
  | 'commit_crimes'
  | 'extort_territory'
  | 'win_shootout'
  | 'earn_cash'
  | 'low_wanted';

export interface Contract {
  id: string;
  kind: ContractKind;
  title: string;
  target: number;
  progress: number;
  roundsLeft: number;
  rewardCash: number;
  rewardPoints: number;
  goodFilter?: GoodId;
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
  fakeCash: number;
  fakeCashQuality: number; // 50..95 beeinflusst Wasch-Erfolg
  bankBalance: number;
  loanAmount: number;
  loanRoundsLeft: number;
  loanInvestment: number;
  points: number;
  hp: number;
  maxHp: number;
  wanted: number;
  jailTurns: number;
  weaponId: string;
  armorVest: boolean;
  dynamite: number;
  carId: string | null;
  carCondition: number;
  booze: number; // Legacy sync with goods.whisky
  goods: Record<GoodId, number>;
  gangCount: number;
  gangPower: number;
  gangWages: number;
  gangWeapons: number;
  specialists: SpecialistId[];
  upgrades: HideoutUpgradeId[];
  contracts: Contract[];
  contractsCompleted: number;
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

export interface RelationEntry {
  status: RelationStatus;
  truceTurns: number;
  tension: number; // 0..100
}

export interface WorldEffect {
  id: string;
  title: string;
  body: string;
  effectBadge: string;
  priceBoostGood?: GoodId;
  priceDropGood?: GoodId;
  policeBoost?: boolean;
  bribeDiscount?: boolean;
  casinoBonus?: boolean;
}

export interface GoodMarketQuote {
  buy: number;
  sell: number;
  trend: PriceTrend;
}

export interface MarketPrices {
  harborBuy: number;
  stationBuy: number;
  pubSell: number;
  casinoSell: number;
  goods: Record<GoodId, GoodMarketQuote>;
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
  triggerChaseOnWin?: boolean;
  onWinAction?:
    | 'bank_heist'
    | 'jeweler_heist'
    | 'train_heist'
    | 'armored_heist'
    | 'mayor_hit'
    | 'extort_takeover'
    | 'police_escape'
    | 'rival_duel'
    | 'turf_defend';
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

export interface HeistPlanState {
  target: HeistTarget;
  title: string;
  subtitle: string;
  baseLootMin: number;
  baseLootMax: number;
  bribeCost: number;
  enemyHp: number;
  enemyPower: number;
  rewardPoints: number;
  wantedGain: number;
}

export interface SafeCrackState {
  target: 'bank' | 'jeweler' | 'train';
  title: string;
  stages: number;
  zoneWidth: number; // Prozent (breiter = leichter)
  speed: number;
  lootCash: number;
  rewardPoints: number;
  wantedGain: number;
  fallbackEnemy: CombatEnemy;
  difficulty?: TaskDifficulty;
}

export interface ChaseState {
  reason: string;
  durationSec: number;
  speedMult: number;
  shields: number;
  pendingCash: number;
  pendingPoints: number;
  pendingTag?: 'bank' | 'jeweler' | 'train' | 'armored' | 'car_theft';
  stolenCarId?: string;
  difficulty?: TaskDifficulty;
}

export interface HotwireState {
  carId: string;
  carName: string;
  approach: HeistApproach;
  difficulty?: TaskDifficulty;
}

export interface PressState {
  cost: number;
  baseFake: number;
  difficulty?: TaskDifficulty;
}

export interface BoatState {
  depositCost: number;
  difficulty?: TaskDifficulty;
}

export interface BreakoutState {
  jailTurns: number;
  difficulty?: TaskDifficulty;
}

export interface SniperState {
  rewardCash: number;
  rewardPoints: number;
  fallbackEnemy: CombatEnemy;
  difficulty?: TaskDifficulty;
}

export interface StealthState {
  target: 'bank' | 'jeweler' | 'train';
  title: string;
  nextSafe: SafeCrackState;
  fallbackEnemy: CombatEnemy;
  difficulty?: TaskDifficulty;
}

export interface EventChoice {
  id: string;
  label: string;
  hint: string;
  minCash?: number;
}

export interface RandomEventState {
  id: string;
  title: string;
  description: string;
  kicker: string;
  choices: EventChoice[];
  resolvedText?: string;
  resolvedTone?: 'good' | 'bad' | 'info';
}

export interface TurfAttackState {
  attackerId: number;
  attackerName: string;
  attackerColor: string;
  locationId: LocationId;
  enemyHp: number;
  enemyPower: number;
}

export interface CourtState {
  playerId: number;
  charge: string;
  bailCost: number;
  lawyerCost: number;
  bribeCost: number;
  baseSentence: number;
  hasConsigliere: boolean;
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
  accountantBonus: number;
  incomeInvestment: number;
  incomeBankInterest: number;
  expenseWages: number;
  expenseSpecialists: number;
  expenseLoanInterest: number;
  netChange: number;
  foreclosed: boolean;
  rankUp?: string;
  escalationLabel: string;
  headline: WorldEffect;
}

export interface GameConfig {
  players: Array<{ name: string; isAI: boolean }>;
  endYear: number | null;
  difficulty: Difficulty;
}

export interface GameState {
  phase: GamePhase;
  round: number;
  year: number;
  month: number;
  endYear: number | null;
  difficulty: Difficulty;
  currentPlayerIndex: number;
  players: Player[];
  territories: Partial<Record<LocationId, TerritoryControl>>;
  relations: Record<string, RelationEntry>; // key: "minId-maxId"
  police: MovingEntity;
  armoredCar: MovingEntity;
  roadblock: MovingEntity;
  market: MarketPrices;
  worldEffect: WorldEffect;
  escalation: 1 | 2 | 3 | 4;
  logs: LogEntry[];
  nextLogId: number;
  activeLocation: LocationId | null;
  activeCombat: CombatState | null;
  activeCasino: boolean;
  activeCourt: CourtState | null;
  activeHeistPlan: HeistPlanState | null;
  activeSafeCrack: SafeCrackState | null;
  activeChase: ChaseState | null;
  activeHotwire: HotwireState | null;
  activePress: PressState | null;
  activeBoat: BoatState | null;
  activeBreakout: BreakoutState | null;
  activeSniper: SniperState | null;
  activeStealth: StealthState | null;
  activePubJob: { kind: PubJobKind; difficulty?: TaskDifficulty } | null;
  activeEvent: RandomEventState | null;
  activeTurfAttack: TurfAttackState | null;
  turnSummary: TurnSummaryData | null;
  winnerId: number | null;
  winReason: string | null;
  actionsTakenThisTurn: number;
  pubJobDoneThisTurn: boolean;
  pubJobBag: PubJobKind[];
  lastPubJobKind: PubJobKind | null;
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
