import type {
  CarDef,
  GangRoleDef,
  GoodDef,
  GoodId,
  HideoutUpgradeDef,
  LocationDef,
  LocationId,
  MapTile,
  RankDef,
  SpecialistDef,
  WeaponDef,
  WorldEffect,
} from './types';

// Authentische Commodore 64 VIC-II 16-Farben-Palette (Colodore / Pepto)
export const C64 = {
  black: '#000000',
  white: '#FFFFFF',
  red: '#813338',
  cyan: '#75CEC8',
  purple: '#8E3C97',
  green: '#56AC4D',
  blue: '#2E2C9B',
  yellow: '#EDF171',
  orange: '#8E5029',
  brown: '#553800',
  lightRed: '#C46C71',
  darkGrey: '#4A4A4A',
  midGrey: '#7B7B7B',
  lightGreen: '#A9FF9F',
  lightBlue: '#706DEB',
  lightGrey: '#B2B2B2',
} as const;

export const PLAYER_COLORS = [
  { hex: C64.yellow, name: 'GELB' },
  { hex: C64.cyan, name: 'TÜRKIS' },
  { hex: C64.lightRed, name: 'ROT' },
  { hex: C64.lightGreen, name: 'GRÜN' },
];

export const DEFAULT_RIVAL_NAMES = [
  'AL CAPONE',
  'BUGSY MORAN',
  'LUCKY LUCIANO',
  'DUTCH SCHULTZ',
];

export const MONTH_NAMES = [
  'JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN',
  'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ',
];

export const ESCALATION_LABELS: Record<1 | 2 | 3 | 4, { label: string; color: string }> = {
  1: { label: 'RUHIG', color: C64.lightGreen },
  2: { label: 'ANGESPANNT', color: C64.yellow },
  3: { label: 'HEISS', color: C64.orange },
  4: { label: 'AUSNAHMEZUST.', color: C64.lightRed },
};

export const MAP_COLS = 12;
export const MAP_ROWS = 9;

export const LOCATIONS: Record<LocationId, LocationDef> = {
  bank: {
    id: 'bank',
    name: 'FIRST NATIONAL BANK',
    shortName: 'BANK',
    subtitle: 'Konto, Zinsen & Tresor-Coup',
    x: 2,
    y: 1,
    color: C64.yellow,
    accent: C64.brown,
    hotkey: 'B',
  },
  police: {
    id: 'police',
    name: 'POLIZEIPRÄSIDIUM',
    shortName: 'POLIZEI',
    subtitle: 'Bestechung & Aktenvernichtung',
    x: 5,
    y: 1,
    color: C64.lightBlue,
    accent: C64.blue,
    hotkey: 'P',
  },
  cityhall: {
    id: 'cityhall',
    name: 'RATHAUS CHICAGO',
    shortName: 'RATHAUS',
    subtitle: 'Sitz des Bürgermeisters',
    x: 8,
    y: 1,
    color: C64.white,
    accent: C64.midGrey,
    hotkey: 'R',
  },
  jeweler: {
    id: 'jeweler',
    name: 'JUWELIER TIFFANY',
    shortName: 'JUWELIER',
    subtitle: 'Tresor-Einbruch, Seide & Schutzgeld',
    x: 1,
    y: 3,
    color: C64.cyan,
    accent: C64.blue,
    hotkey: 'J',
    extortable: true,
    baseProtectionIncome: 480,
  },
  hotel: {
    id: 'hotel',
    name: 'HOTEL PALACE',
    shortName: 'HOTEL',
    subtitle: 'Unterschlupf-Upgrades, Zigarren & Anteile',
    x: 4,
    y: 3,
    color: C64.purple,
    accent: C64.lightRed,
    hotkey: 'H',
    buyable: true,
    buyPrice: 14000,
    propertyIncome: 1150,
  },
  casino: {
    id: 'casino',
    name: 'GRAND CASINO',
    shortName: 'CASINO',
    subtitle: 'Roulette, Slots, 17 & 4 · VIP-Markt',
    x: 7,
    y: 3,
    color: C64.lightRed,
    accent: C64.yellow,
    hotkey: 'C',
    extortable: true,
    baseProtectionIncome: 720,
    buyable: true,
    buyPrice: 22000,
    propertyIncome: 1950,
  },
  hospital: {
    id: 'hospital',
    name: 'ST. MERCY HOSPITAL',
    shortName: 'KLINIK',
    subtitle: 'Heilung & Apotheken-Hintertür',
    x: 10,
    y: 3,
    color: C64.white,
    accent: C64.red,
    hotkey: 'K',
  },
  weapons: {
    id: 'weapons',
    name: 'WAFFEN-JOE',
    shortName: 'WAFFEN',
    subtitle: 'Revolver, Tommy Gun & Dynamit',
    x: 1,
    y: 5,
    color: C64.red,
    accent: C64.orange,
    hotkey: 'W',
  },
  pub_angel: {
    id: 'pub_angel',
    name: 'ZUM BLAUEN ENGEL',
    shortName: 'KNEIPE',
    subtitle: 'Bande, Spezialisten & Schwarzmarkt',
    x: 4,
    y: 5,
    color: C64.orange,
    accent: C64.yellow,
    hotkey: 'E',
    extortable: true,
    baseProtectionIncome: 340,
    buyable: true,
    buyPrice: 8500,
    propertyIncome: 700,
  },
  shops: {
    id: 'shops',
    name: 'MAXWELL ST. LÄDEN',
    shortName: 'LÄDEN',
    subtitle: 'Schutzgeld, Seide & Blüten waschen',
    x: 7,
    y: 5,
    color: C64.lightGreen,
    accent: C64.green,
    hotkey: 'L',
    extortable: true,
    baseProtectionIncome: 420,
  },
  subway: {
    id: 'subway',
    name: 'U-BAHN-STATION',
    shortName: 'U-BAHN',
    subtitle: 'Taschendiebstahl & Abtauchen',
    x: 10,
    y: 5,
    color: C64.lightGrey,
    accent: C64.darkGrey,
    hotkey: 'U',
  },
  garage: {
    id: 'garage',
    name: "MIKE'S AUTOHAUS",
    shortName: 'AUTOS',
    subtitle: 'Wagen kaufen, reparieren & kurzschließen',
    x: 1,
    y: 7,
    color: C64.cyan,
    accent: C64.darkGrey,
    hotkey: 'A',
  },
  loanshark: {
    id: 'loanshark',
    name: 'KREDIT-HAI TONY',
    shortName: 'KREDIT',
    subtitle: 'Darlehen & Kredit-Anlagen',
    x: 4,
    y: 7,
    color: C64.yellow,
    accent: C64.red,
    hotkey: 'T',
  },
  forger: {
    id: 'forger',
    name: 'BLÜTEN-EDE',
    shortName: 'BLÜTEN',
    subtitle: 'Falschgeld & Morphium-Ankauf',
    x: 6,
    y: 7,
    color: C64.purple,
    accent: C64.lightGreen,
    hotkey: 'F',
  },
  station: {
    id: 'station',
    name: 'UNION STATION',
    shortName: 'BAHNHOF',
    subtitle: 'Whisky, Seide & Postzug-Coup',
    x: 8,
    y: 7,
    color: C64.brown,
    accent: C64.yellow,
    hotkey: 'S',
  },
  harbor_bar: {
    id: 'harbor_bar',
    name: 'HAFEN-DESTILLE',
    shortName: 'HAFEN',
    subtitle: 'Whisky & Kuban. Zigarren (Import)',
    x: 10,
    y: 7,
    color: C64.green,
    accent: C64.cyan,
    hotkey: 'D',
  },
};

export const LOCATION_LIST: LocationDef[] = Object.values(LOCATIONS);

export const GOODS: Record<GoodId, GoodDef> = {
  whisky: {
    id: 'whisky',
    name: 'Schmuggel-Whisky',
    shortName: 'Whisky',
    unit: 'Fass',
    minBuy: 60,
    maxBuy: 115,
    minSell: 145,
    maxSell: 245,
    wantedPerUnit: 2,
    pointsPerUnit: 18,
    buyAt: ['harbor_bar', 'station'],
    sellAt: ['pub_angel', 'casino'],
    riskLabel: 'Mittel',
  },
  cigars: {
    id: 'cigars',
    name: 'Kuban. Zigarren',
    shortName: 'Zigarren',
    unit: 'Kiste',
    minBuy: 40,
    maxBuy: 75,
    minSell: 95,
    maxSell: 155,
    wantedPerUnit: 1,
    pointsPerUnit: 12,
    buyAt: ['harbor_bar'],
    sellAt: ['hotel', 'casino'],
    riskLabel: 'Niedrig',
  },
  silk: {
    id: 'silk',
    name: 'Schmuggel-Seide',
    shortName: 'Seide',
    unit: 'Ballen',
    minBuy: 95,
    maxBuy: 170,
    minSell: 210,
    maxSell: 350,
    wantedPerUnit: 2,
    pointsPerUnit: 25,
    buyAt: ['station'],
    sellAt: ['shops', 'jeweler'],
    riskLabel: 'Mittel',
  },
  morphine: {
    id: 'morphine',
    name: 'Morphium-Koffer',
    shortName: 'Morphium',
    unit: 'Koffer',
    minBuy: 190,
    maxBuy: 290,
    minSell: 390,
    maxSell: 610,
    wantedPerUnit: 5,
    pointsPerUnit: 42,
    buyAt: ['hospital'],
    sellAt: ['pub_angel', 'forger'],
    riskLabel: 'HOCH!',
  },
};

export const GOOD_IDS: GoodId[] = ['whisky', 'cigars', 'silk', 'morphine'];

export const SPECIALISTS: SpecialistDef[] = [
  {
    id: 'safecracker',
    name: 'Safeknacker',
    nickname: 'Flinke Finger',
    hireCost: 1100,
    monthlyWage: 160,
    minRank: 2,
    effectText: 'Breitere Tresor-Zone (+50%) & +20% Tresor-Beute',
  },
  {
    id: 'driver',
    name: 'Fluchtfahrer',
    nickname: 'Nitro-Nick',
    hireCost: 1250,
    monthlyWage: 175,
    minRank: 1,
    effectText: '+2 Bewegungspunkte/Runde & +1 Schild bei Verfolgung',
  },
  {
    id: 'lawyer',
    name: 'Consigliere',
    nickname: 'Anwalt Saul',
    hireCost: 1450,
    monthlyWage: 210,
    minRank: 2,
    effectText: '-30% Kaution & Bestechung, +20% Freispruch-Chance',
  },
  {
    id: 'accountant',
    name: 'Buchhalter',
    nickname: 'Zahlen-Louie',
    hireCost: 1600,
    monthlyWage: 190,
    minRank: 3,
    effectText: '+15% Schutzgeld/Immobilien & sicheres Blüten-Waschen',
  },
];

export const HIDEOUT_UPGRADES: HideoutUpgradeDef[] = [
  {
    id: 'cellar',
    name: 'Geheimkeller',
    cost: 1600,
    effectText: '+6 Lagerplatz für alle Schmuggelwaren',
  },
  {
    id: 'armory',
    name: 'Waffenlager',
    cost: 2400,
    effectText: '+12 permanente Kampfkraft für deine Bande',
  },
  {
    id: 'scanner',
    name: 'Polizei-Funkscanner',
    cost: 2100,
    effectText: '-35% Risiko für Razzien & Hinterhalte',
  },
];

export function buildChicagoGrid(): MapTile[][] {
  const grid: MapTile[][] = [];
  for (let y = 0; y < MAP_ROWS; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < MAP_COLS; x++) {
      let kind: MapTile['kind'] = 'block';
      if (x === 11) {
        kind = 'water';
      } else if (y === 0 || y === 2 || y === 4 || y === 6 || y === 8) {
        kind = 'road';
      } else if (x === 0 || x === 3 || x === 9) {
        kind = 'road';
      } else if (x === 6 && (y === 1 || y === 3 || y === 5)) {
        kind = 'road';
      }
      if ((x === 10 && y === 1) || (x === 2 && y === 3) || (x === 5 && y === 5)) {
        kind = 'park';
      }
      if (y === 7 && x === 7) {
        kind = 'rail';
      }
      row.push({ x, y, kind });
    }
    grid.push(row);
  }

  for (const loc of LOCATION_LIST) {
    grid[loc.y][loc.x] = {
      x: loc.x,
      y: loc.y,
      kind: 'building',
      locationId: loc.id,
    };
  }
  return grid;
}

export const CHICAGO_GRID = buildChicagoGrid();

export const WEAPONS: WeaponDef[] = [
  { id: 'fists', name: 'Fäuste', price: 0, power: 4, minRank: 0, desc: 'Nur für Notfälle.' },
  { id: 'knuckles', name: 'Schlagring', price: 120, power: 9, minRank: 0, desc: 'Überzeugt in engen Gassen.' },
  { id: 'knife', name: 'Springmesser', price: 260, power: 14, minRank: 0, desc: 'Lautlos und schnell.' },
  { id: 'revolver', name: '.38 Revolver', price: 650, power: 24, minRank: 1, desc: 'Klassiker der Unterwelt.' },
  { id: 'shotgun', name: 'Schrotflinte', price: 1450, power: 38, minRank: 2, desc: 'Brachiale Stoppwirkung.' },
  { id: 'tommy', name: 'Tommy Gun (MP)', price: 3200, power: 62, minRank: 4, desc: 'Chicago Typewriter.' },
];

export const CARS: CarDef[] = [
  { id: 'ford_t', name: 'Ford Modell T', price: 950, moves: 7, cargo: 4, armor: 5, desc: 'Klapprig, aber schneller als zu Fuß.' },
  { id: 'buick', name: 'Buick Sedan', price: 2400, moves: 10, cargo: 8, armor: 12, desc: 'Solider Schmuggler-Wagen.' },
  { id: 'cadillac', name: 'Cadillac V8', price: 5200, moves: 13, cargo: 12, armor: 18, desc: 'Schnellstes Fluchtauto Chicagos.' },
  { id: 'packard', name: 'Gepanz. Packard', price: 9800, moves: 12, cargo: 10, armor: 40, desc: 'Schussfest (+1 Chase-Schild).' },
];

export const GANG_ROLES: GangRoleDef[] = [
  { id: 'thug', name: 'Schläger', hireCost: 350, monthlyWage: 90, power: 10, minRank: 1, desc: 'Hilft beim Schutzgeld.' },
  { id: 'gunman', name: 'Revolverheld', hireCost: 850, monthlyWage: 210, power: 24, minRank: 3, desc: 'Sicher im Feuergefecht.' },
  { id: 'enforcer', name: 'Profi-Killer', hireCost: 1900, monthlyWage: 440, power: 48, minRank: 5, desc: 'Für Bank & Rathaus.' },
];

export const RANKS: RankDef[] = [
  { level: 0, title: 'Anfänger', minPoints: 0, respectBonus: 0 },
  { level: 1, title: 'Kleinganove', minPoints: 100, respectBonus: 5 },
  { level: 2, title: 'Taschendieb', minPoints: 250, respectBonus: 10 },
  { level: 3, title: 'Einbrecher', minPoints: 500, respectBonus: 16 },
  { level: 4, title: 'Schmuggler', minPoints: 900, respectBonus: 22 },
  { level: 5, title: 'Gangster', minPoints: 1500, respectBonus: 30 },
  { level: 6, title: 'Bandenchef', minPoints: 2500, respectBonus: 40 },
  { level: 7, title: 'Pate', minPoints: 4000, respectBonus: 52 },
  { level: 8, title: 'König v. Chicago', minPoints: 6000, respectBonus: 65 },
  { level: 9, title: 'Chef d. Unterwelt', minPoints: 8500, respectBonus: 80 },
];

export const WORLD_EFFECTS: WorldEffect[] = [
  {
    id: 'prohibition_spike',
    title: 'PROHIBITION VERSCHÄRFT!',
    body: 'Trockene Kehlen in Chicago — Kneipen & Casino zahlen Höchstpreise für Whisky.',
    effectBadge: 'WHISKY-VERKAUF +35%',
    priceBoostGood: 'whisky',
  },
  {
    id: 'whisky_ship',
    title: 'SCHMUGGLER-SCHIFF GELANDET',
    body: 'Am Lake Michigan werden günstige Fässer abgeladen.',
    effectBadge: 'WHISKY-EINKAUF -25%',
    priceDropGood: 'whisky',
  },
  {
    id: 'cigar_boom',
    title: 'GALA IM HOTEL PALACE',
    body: 'Die High Society sucht dringend kubanische Zigarren.',
    effectBadge: 'ZIGARREN-BOOM +40%',
    priceBoostGood: 'cigars',
  },
  {
    id: 'silk_rush',
    title: 'MODEWELLE AUF DER MAXWELL ST.',
    body: 'Boutiquen & Juweliere reißen sich um Schmuggel-Seide.',
    effectBadge: 'SEIDE-BOOM +35%',
    priceBoostGood: 'silk',
  },
  {
    id: 'clinic_shortage',
    title: 'APOTHEKEN-ENGPASS',
    body: 'Die Unterwelt zahlt Spitzenpreise für Morphium-Koffer.',
    effectBadge: 'MORPHIUM +35%',
    priceBoostGood: 'morphine',
  },
  {
    id: 'police_crackdown',
    title: 'GROSSRAZZIA IM LOOP!',
    body: 'Polizei errichtet Straßensperren und patrouilliert verstärkt.',
    effectBadge: 'STRASSENSPERRE AKTIV',
    policeBoost: true,
  },
  {
    id: 'corruption_wave',
    title: 'KORRUPTIONSSKANDAL!',
    body: 'Beamte im Präsidium nehmen heute besonders günstige „Spenden“ an.',
    effectBadge: 'BESTECHUNG -25%',
    bribeDiscount: true,
  },
  {
    id: 'casino_night',
    title: 'GLÜCKSNACHT IN CHICAGO',
    body: 'Hohe Einsätze & volle Kassen im Grand Casino.',
    effectBadge: 'CASINO-FIEBER',
    casinoBonus: true,
  },
];

export const BASE_FOOT_MOVES = 4;
export const BASE_FOOT_CARGO = 3;
export const LOAN_DEADLINE_ROUNDS = 6;
export const LOAN_INTEREST_RATE = 0.12;
export const INVESTMENT_INTEREST_RATE = 0.08;
export const BANK_INTEREST_RATE = 0.025;
export const SAVE_STORAGE_PREFIX = 'c64_mafia_1986_slot_';
