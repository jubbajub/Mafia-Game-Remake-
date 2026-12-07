import type {
  CampaignChapterDef,
  GameState,
  HallOfFameEntry,
  LocationId,
  MetaProfile,
  Player,
  ScenarioDef,
  ScenarioId,
  SupplyChainDef,
  TrophyDef,
} from './types';

const META_STORAGE_KEY = 'c64_mafia_1986_meta_v1';

// === 4 SPEZIAL-SZENARIEN ===
export const SCENARIOS: Record<ScenarioId, ScenarioDef> = {
  classic: {
    id: 'classic',
    name: 'Klassik 1925',
    badge: 'STANDARD',
    description: 'Ausgewogener Start in Chicago ($500 Startkapital, ruhige Polizei).',
    startCash: 500,
    startLoan: 0,
    startWanted: 0,
    startCarId: null,
    startWhisky: 0,
    startEscalation: 1,
    pointsMult: 1,
    lootMult: 1,
  },
  ragged: {
    id: 'ragged',
    name: 'Aus der Gosse',
    badge: '+25% PKT.',
    description: 'Starte fast mittellos ($150), aber jeder Erfolg bringt +25% mehr Ruf-Punkte.',
    startCash: 150,
    startLoan: 0,
    startWanted: 5,
    startCarId: null,
    startWhisky: 0,
    startEscalation: 1,
    pointsMult: 1.25,
    lootMult: 1,
  },
  smuggler: {
    id: 'smuggler',
    name: 'Schmuggel-Baron',
    badge: 'LIEFERWAGEN',
    description: 'Start mit Ford-T & 4 Kisten Whisky — dafür Polizei bereits auf Stufe 2.',
    startCash: 350,
    startLoan: 0,
    startWanted: 15,
    startCarId: 'ford_t',
    startWhisky: 4,
    startEscalation: 2,
    pointsMult: 1,
    lootMult: 1.05,
  },
  fbi_hunt: {
    id: 'fbi_hunt',
    name: 'FBI-Großfahndung',
    badge: '+35% BEUTE',
    description: 'Hardcore: 40% Fahndung & $1.000 Kredit-Schuld, aber +35% Beute bei Coups.',
    startCash: 650,
    startLoan: 1000,
    startWanted: 40,
    startCarId: null,
    startWhisky: 0,
    startEscalation: 2,
    pointsMult: 1.15,
    lootMult: 1.35,
  },
};

export const SCENARIO_LIST: ScenarioDef[] = [
  SCENARIOS.classic,
  SCENARIOS.ragged,
  SCENARIOS.smuggler,
  SCENARIOS.fbi_hunt,
];

// === BETRIEBS-AUSBAUSTUFEN (1..4) ===
export const BUSINESS_LEVELS: Record<
  1 | 2 | 3 | 4,
  { name: string; incomeMult: number; respectPerMonth: number; upgradeCostMult: number }
> = {
  1: { name: 'Hinterhof', incomeMult: 1.0, respectPerMonth: 0, upgradeCostMult: 0 },
  2: { name: 'Etabliert', incomeMult: 1.45, respectPerMonth: 15, upgradeCostMult: 0.4 },
  3: { name: 'Syndikat-Zentrale', incomeMult: 1.95, respectPerMonth: 35, upgradeCostMult: 0.65 },
  4: { name: 'Monopol', incomeMult: 2.6, respectPerMonth: 70, upgradeCostMult: 1.0 },
};

export function getBusinessUpgradeCost(baseBuyPrice: number, currentLevel: number): number {
  const next = (currentLevel + 1) as 2 | 3 | 4;
  const info = BUSINESS_LEVELS[next];
  if (!info) return 0;
  return Math.round((baseBuyPrice * info.upgradeCostMult) / 50) * 50;
}

export function getCamouflageCost(baseBuyPrice: number): number {
  return Math.max(450, Math.round((baseBuyPrice * 0.25) / 50) * 50);
}

// === 3 LIEFERKETTEN-SYNERGIEN ===
export const SUPPLY_CHAINS: SupplyChainDef[] = [
  {
    id: 'prohibition',
    name: 'Prohibition-Kette',
    locations: ['pub_angel', 'casino'],
    requireOwned: false,
    monthlyBonusCash: 480,
    effectText: '+$480/Monat & +20% Whisky-Absatzbonus',
  },
  {
    id: 'laundering',
    name: 'Geldwäsche-Kette',
    locations: ['shops', 'hotel'],
    requireOwned: false,
    monthlyBonusCash: 180,
    autoLaunderFake: 600,
    effectText: 'Wäscht monatlich bis zu $600 Blüten zu 85% sauber (+$180/Monat)',
  },
  {
    id: 'luxury',
    name: 'Luxus-Lieferkette',
    locations: ['station', 'jeweler'],
    requireOwned: false,
    monthlyBonusCash: 420,
    bonusGoods: { silk: 1, cigars: 1 },
    effectText: '+$420/Monat & liefert +1 Seide +1 Zigarren (falls Laderaum frei)',
  },
];

export function getActiveSupplyChains(
  territories: GameState['territories'],
  playerId: number
): SupplyChainDef[] {
  return SUPPLY_CHAINS.filter((chain) =>
    chain.locations.every((locId) => {
      const t = territories[locId as LocationId];
      if (!t || t.ownerId !== playerId) return false;
      if (chain.requireOwned && t.type !== 'owned') return false;
      return true;
    })
  );
}

// === 5-KAPITEL-STORY-KAMPAGNE ===
export const CAMPAIGN_CHAPTERS: CampaignChapterDef[] = [
  {
    chapter: 1,
    era: '1925 · DIE ANFÄNGE',
    title: 'Die Straße gehört dir',
    briefing:
      'Chicago ist aufgeteilt, aber in den Gassen rund um den Blauen Engel wartet leichtes Geld. Verschaffe dir Respekt, kassiere dein erstes Schutzgeld und stelle den lokalen Schläger.',
    bossName: '„Knuckles“ O’Malley',
    bossHp: 90,
    bossPower: 18,
    rewardCash: 850,
    rewardPoints: 180,
    wantedGain: 10,
    checkGoals: (p, s) => {
      const ownedOrProt = Object.values(s.territories).filter((t) => t?.ownerId === p.id).length;
      const stats = p.campaignStats;
      return [
        { label: 'Mind. 400 Ruf-Punkte erreichen', done: p.points >= 400, progress: `${Math.min(p.points, 400)}/400` },
        { label: '1 Revier kontrollieren', done: ownedOrProt >= 1, progress: `${Math.min(ownedOrProt, 1)}/1` },
        { label: '1 Kneipen-Gelegenheitsjob abschließen', done: stats.pubJobsDone >= 1, progress: `${Math.min(stats.pubJobsDone, 1)}/1` },
      ];
    },
  },
  {
    chapter: 2,
    era: '1926 · PROHIBITION',
    title: 'Flüssiges Gold',
    briefing:
      'Auf dem Lake Michigan schwimmt ein Vermögen. Bringe eine Boot-Ladung sicher an Land, handle auf dem Schwarzmarkt und heuere einen Spezialisten für deine Crew an.',
    bossName: 'Zoll-Inspektor Briggs',
    bossHp: 125,
    bossPower: 25,
    rewardCash: 1700,
    rewardPoints: 300,
    wantedGain: 15,
    checkGoals: (p) => {
      const stats = p.campaignStats;
      return [
        { label: '1 Schmuggel-Boot-Fahrt gewinnen', done: stats.boatRunsWon >= 1, progress: `${Math.min(stats.boatRunsWon, 1)}/1` },
        { label: '8 Schwarzmarkt-Waren handeln', done: stats.goodsTraded >= 8, progress: `${Math.min(stats.goodsTraded, 8)}/8` },
        { label: '1 Spezialisten anheuern', done: p.specialists.length >= 1, progress: `${Math.min(p.specialists.length, 1)}/1` },
      ];
    },
  },
  {
    chapter: 3,
    era: '1928 · FALSCHGELD',
    title: 'Der Blüten-Ring',
    briefing:
      'Blüten-Edes neue Druckplatten sind Gold wert. Liefere saubere Druckqualität (Note B oder A), wasche Falschgeld und kaufe deine erste eigene Immobilie.',
    bossName: '„Silberzunge“ Marchetti',
    bossHp: 155,
    bossPower: 32,
    rewardCash: 2900,
    rewardPoints: 450,
    wantedGain: 18,
    checkGoals: (p, s) => {
      const owned = Object.values(s.territories).filter((t) => t?.ownerId === p.id && t.type === 'owned').length;
      const stats = p.campaignStats;
      return [
        { label: 'Druckerei mit Note B oder A schaffen', done: stats.pressGradeBPlus >= 1, progress: `${Math.min(stats.pressGradeBPlus, 1)}/1` },
        { label: '$1.200 Falschgeld waschen', done: stats.fakeLaundered >= 1200, progress: `$${Math.min(stats.fakeLaundered, 1200)}/$1200` },
        { label: '1 Betrieb kaufen', done: owned >= 1, progress: `${Math.min(owned, 1)}/1` },
      ];
    },
  },
  {
    chapter: 4,
    era: '1930 · BANDENKRIEG',
    title: 'Krieg der Familien',
    briefing:
      'Die rivalisierenden Familien werden nervös. Ziehe einen großen Coup durch, baue einen Betrieb auf Stufe 3 aus und beweise dich im Kugelhagel.',
    bossName: 'Killer „Scarface“ Vane',
    bossHp: 195,
    bossPower: 40,
    rewardCash: 4600,
    rewardPoints: 700,
    wantedGain: 22,
    checkGoals: (p, s) => {
      const maxLvl = Object.values(s.territories)
        .filter((t) => t?.ownerId === p.id && t.type === 'owned')
        .reduce((m, t) => Math.max(m, t?.level ?? 1), 0);
      const stats = p.campaignStats;
      return [
        { label: '1 großen Coup (Bank/Juwelier/Zug)', done: stats.majorHeistsWon >= 1, progress: `${Math.min(stats.majorHeistsWon, 1)}/1` },
        { label: '1 Betrieb auf Stufe 3 ausbauen', done: maxLvl >= 3, progress: `${Math.min(maxLvl, 3)}/3` },
        { label: '2 Schießereien gewinnen', done: p.shootoutsWon >= 2, progress: `${Math.min(p.shootoutsWon, 2)}/2` },
      ];
    },
  },
  {
    chapter: 5,
    era: '1932 · FINALE',
    title: 'Der Thron von Chicago',
    briefing:
      'Alles läuft auf das große Finale zu. Überfalle den Geldtransporter, schalte den Bürgermeister aus und zerschlage die FBI-Sonderkommission.',
    bossName: 'FBI-Agent Eliot Vance',
    bossHp: 245,
    bossPower: 48,
    rewardCash: 8000,
    rewardPoints: 1200,
    wantedGain: 35,
    checkGoals: (p) => [
      { label: 'Geldtransporter überfallen', done: p.robbedArmoredCar, progress: p.robbedArmoredCar ? '✓' : '0/1' },
      { label: 'Bürgermeister ausschalten', done: p.eliminatedMayor, progress: p.eliminatedMayor ? '✓' : '0/1' },
      { label: '8.500 Ruf-Punkte (Chef d. Unterwelt)', done: p.points >= 8500, progress: `${Math.min(p.points, 8500)}/8500` },
    ],
  },
];

// === 14 TROPHÄEN ===
export const TROPHIES: TrophyDef[] = [
  { id: 'first_blood', name: 'Erste Blutspur', icon: '🔫', desc: 'Gewinne deine erste Schießerei.' },
  { id: 'pub_worker', name: 'Stammgast', icon: '🥃', desc: 'Schließe einen Kneipen-Gelegenheitsjob ab.' },
  { id: 'master_printer', name: 'Meisterdrucker', icon: '💵', desc: 'Erreiche Note A in der Blüten-Presse.' },
  { id: 'ghost_boat', name: 'Geisterboot', icon: '🚤', desc: 'Schmuggle eine Ladung über den Lake Michigan.' },
  { id: 'houdini', name: 'Houdini von Joliet', icon: '🗝️', desc: 'Brich erfolgreich aus dem Gefängnis aus.' },
  { id: 'poker_shark', name: 'Poker-Hai', icon: '🃏', desc: 'Gewinne einen Pot beim Texas Hold’em Poker.' },
  { id: 'sniper_ace', name: 'Kalte Hand', icon: '🎯', desc: 'Eliminiere den Bürgermeister per Scharfschützengewehr.' },
  { id: 'supply_baron', name: 'Lieferketten-Baron', icon: '⛓️', desc: 'Aktiviere mindestens 1 Lieferketten-Synergie.' },
  { id: 'monopoly_king', name: 'Monopolist', icon: '🏛️', desc: 'Baue einen Betrieb auf Stufe 4 (Monopol) aus.' },
  { id: 'chapter_1', name: 'Straßen-Boss', icon: '⭐', desc: 'Besiege den Boss von Kapitel 1.' },
  { id: 'chapter_5', name: 'Legende von Chicago', icon: '👑', desc: 'Schließe alle 5 Story-Kapitel ab.' },
  { id: 'rich_25k', name: 'Goldener Tresor', icon: '💰', desc: 'Besitze mindestens $25.000 Gesamtvermögen.' },
  { id: 'endless_mogul', name: 'Endlos-Pate', icon: '♾️', desc: 'Starte das Endlos-Imperium nach einem Sieg.' },
  { id: 'fbi_survivor', name: 'Unantastbar', icon: '🛡️', desc: 'Gewinne eine Partie im Szenario FBI-Großfahndung.' },
  { id: 'shaft_phantom', name: 'Schacht-Phantom', icon: '🪢', desc: 'Schließe einen Schachtraub ohne einzigen Treffer ab.' },
];

const STARTER_SCENARIOS: ScenarioId[] = ['classic', 'ragged'];

export function isScenarioUnlocked(scenarioId: ScenarioId, profile: MetaProfile): boolean {
  if (STARTER_SCENARIOS.includes(scenarioId)) return true;
  return STARTER_SCENARIOS.some((id) => profile.completedScenarios.includes(id));
}

export function loadMetaProfile(): MetaProfile {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) {
      return {
        hallOfFame: [],
        unlockedTrophies: {},
        completedScenarios: [],
        lifetimeStats: { gamesFinished: 0, victories: 0, bestCash: 0 },
      };
    }
    const parsed = JSON.parse(raw) as Partial<MetaProfile>;
    const hallOfFame = Array.isArray(parsed.hallOfFame) ? parsed.hallOfFame.slice(0, 10) : [];
    const derivedCompleted = new Set<ScenarioId>(
      Array.isArray(parsed.completedScenarios)
        ? parsed.completedScenarios.filter((id): id is ScenarioId => id in SCENARIOS)
        : []
    );
    // Rückwärtskompatible Ableitung aus bestehenden Hall-of-Fame-Siegen
    for (const entry of hallOfFame) {
      if (!entry.victory) continue;
      const match = SCENARIO_LIST.find((sc) => sc.name === entry.scenarioName);
      if (match) derivedCompleted.add(match.id);
    }
    return {
      hallOfFame,
      unlockedTrophies:
        parsed.unlockedTrophies && typeof parsed.unlockedTrophies === 'object'
          ? parsed.unlockedTrophies
          : {},
      completedScenarios: Array.from(derivedCompleted),
      lifetimeStats: {
        gamesFinished: parsed.lifetimeStats?.gamesFinished ?? 0,
        victories: parsed.lifetimeStats?.victories ?? 0,
        bestCash: parsed.lifetimeStats?.bestCash ?? 0,
      },
    };
  } catch {
    return {
      hallOfFame: [],
      unlockedTrophies: {},
      completedScenarios: [],
      lifetimeStats: { gamesFinished: 0, victories: 0, bestCash: 0 },
    };
  }
}

export function saveMetaProfile(profile: MetaProfile): void {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/storage errors
  }
}

export function markScenarioCompleted(scenarioId: ScenarioId): MetaProfile {
  const profile = loadMetaProfile();
  if (profile.completedScenarios.includes(scenarioId)) return profile;
  const next: MetaProfile = {
    ...profile,
    completedScenarios: [...profile.completedScenarios, scenarioId],
  };
  saveMetaProfile(next);
  return next;
}

export function unlockTrophy(id: string): { unlockedNow: boolean; trophy?: TrophyDef } {
  const def = TROPHIES.find((t) => t.id === id);
  if (!def) return { unlockedNow: false };
  const profile = loadMetaProfile();
  if (profile.unlockedTrophies[id]) return { unlockedNow: false, trophy: def };
  profile.unlockedTrophies[id] = new Date().toLocaleDateString('de-DE');
  saveMetaProfile(profile);
  return { unlockedNow: true, trophy: def };
}

export function recordHallOfFameRun(
  entry: Omit<HallOfFameEntry, 'id' | 'savedAt'>,
  scenarioId?: ScenarioId
): MetaProfile {
  const profile = loadMetaProfile();
  const full: HallOfFameEntry = {
    ...entry,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toLocaleDateString('de-DE'),
  };
  const nextHof = [...profile.hallOfFame, full]
    .sort((a, b) => b.points - a.points || b.netWorth - a.netWorth)
    .slice(0, 10);

  const completed = new Set<ScenarioId>(profile.completedScenarios);
  if (entry.victory && scenarioId && scenarioId in SCENARIOS) {
    completed.add(scenarioId);
  }

  const next: MetaProfile = {
    ...profile,
    hallOfFame: nextHof,
    completedScenarios: Array.from(completed),
    lifetimeStats: {
      gamesFinished: profile.lifetimeStats.gamesFinished + 1,
      victories: profile.lifetimeStats.victories + (entry.victory ? 1 : 0),
      bestCash: Math.max(profile.lifetimeStats.bestCash, entry.netWorth),
    },
  };
  saveMetaProfile(next);
  return next;
}

export function getPlayerNetWorth(p: Player): number {
  return Math.max(0, Math.round(p.cash + p.bankBalance + p.loanInvestment - p.loanAmount));
}
