import type {
  ActiveBarJob,
  BarJobCategory,
  BarJobId,
  BarJobOffer,
  BarJobStage,
  BarJobTemplate,
  LocationId,
  Player,
  TaskDifficulty,
} from './types';

export const MAX_ACTIVE_BAR_JOBS = 3;
export const BAR_BOARD_SIZE = 4;
export const BAR_RETURN_BONUS_MULT = 1.25;

export const BAR_JOB_CATEGORIES: Record<
  BarJobCategory,
  { label: string; color: string; bg: string }
> = {
  courier: { label: 'KURIER', color: '#75CEC8', bg: '#0C1E24' },
  smuggle: { label: 'SCHMUGGEL', color: '#EDF171', bg: '#1D1C08' },
  extort: { label: 'INKASSO', color: '#C46C71', bg: '#291012' },
  sabotage: { label: 'SABOTAGE', color: '#A9FF9F', bg: '#0D2310' },
};

export interface BarTrustTierInfo {
  id: 'bronze' | 'silver' | 'gold';
  label: string;
  color: string;
  rewardMult: number;
  minTrust: number;
  nextTrust: number | null;
}

export function getBarTrustTier(trust: number): BarTrustTierInfo {
  if (trust >= 7) {
    return {
      id: 'gold',
      label: 'GOLD-PATE',
      color: '#EDF171',
      rewardMult: 1.45,
      minTrust: 7,
      nextTrust: null,
    };
  }
  if (trust >= 3) {
    return {
      id: 'silver',
      label: 'SILBER-VERTRAUTER',
      color: '#75CEC8',
      rewardMult: 1.2,
      minTrust: 3,
      nextTrust: 7,
    };
  }
  return {
    id: 'bronze',
    label: 'BRONZE-LAUFBURSCHE',
    color: '#D49B6A',
    rewardMult: 1.0,
    minTrust: 0,
    nextTrust: 3,
  };
}

export const BAR_JOB_TEMPLATES: BarJobTemplate[] = [
  // === 1. KURIER & ÜBERGABE ===
  {
    id: 'secret_envelope',
    category: 'courier',
    title: 'Geheimes Kuvert',
    client: 'Barkeeper Sal',
    description: 'Bringe einen versiegelten Umschlag unter Zeitdruck diskret ans Schließfach.',
    baseCash: 420,
    basePoints: 75,
    wantedGain: 5,
    baseTurns: 3,
    minTrust: 0,
    riskCheck: 'police_control',
    buildStages: (pick) => {
      const target: LocationId = pick % 2 === 0 ? 'station' : 'subway';
      return [
        {
          locationId: target,
          actionLabel: 'Geheimes Kuvert im Schließfach hinterlegen',
          summaryText:
            target === 'station'
              ? 'Umschlag an Union Station abgeben'
              : 'Umschlag an der U-Bahn abgeben',
        },
      ];
    },
  },
  {
    id: 'bribe_case',
    category: 'courier',
    title: 'Bestechungs-Koffer',
    client: 'Stadtrat-Kontakt',
    description: 'Übergib einen prallen Koffer diskret im Rathaus. Senkt zusätzlich deine Fahndung.',
    baseCash: 460,
    basePoints: 90,
    wantedGain: 0,
    wantedReduce: 12,
    baseTurns: 4,
    minTrust: 0,
    buildStages: () => [
      {
        locationId: 'cityhall',
        actionLabel: 'Bestechungs-Koffer diskret übergeben (-12% Fahndung)',
        summaryText: 'Koffer ins Rathaus bringen',
      },
    ],
  },
  {
    id: 'vip_chauffeur',
    category: 'courier',
    title: 'VIP-Chauffeur',
    client: 'Sängerin Lola',
    description: 'Hole den Ehrengast im Hotel Palace ab und fahre ihn sicher zum Grand Casino.',
    baseCash: 760,
    basePoints: 135,
    wantedGain: 4,
    baseTurns: 5,
    minTrust: 2,
    requiresCar: true,
    buildStages: () => [
      {
        locationId: 'hotel',
        actionLabel: 'VIP-Gast am Hotel Palace abholen',
        summaryText: 'VIP im Hotel Palace abholen',
      },
      {
        locationId: 'casino',
        actionLabel: 'VIP-Gast sicher am Grand Casino absetzen',
        summaryText: 'VIP zum Grand Casino fahren',
      },
    ],
  },

  // === 2. SCHMUGGEL & BESCHAFFUNG ===
  {
    id: 'whisky_delivery',
    category: 'smuggle',
    title: 'Sonderlieferung Whisky',
    client: 'Casino-Manager',
    description: 'Übernimm eine reservierte Kiste an der Hafen-Destille und liefere sie ins Casino.',
    baseCash: 680,
    basePoints: 120,
    wantedGain: 9,
    baseTurns: 5,
    minTrust: 0,
    buildStages: () => [
      {
        locationId: 'harbor_bar',
        actionLabel: 'Reservierte Whisky-Kiste übernehmen',
        summaryText: 'Kiste in der Hafen-Destille abholen',
      },
      {
        locationId: 'casino',
        actionLabel: 'Sonderlieferung im Grand Casino abliefern',
        summaryText: 'Kiste ins Grand Casino liefern',
      },
    ],
  },
  {
    id: 'clinic_package',
    category: 'smuggle',
    title: 'Klinik-Paket',
    client: 'Blüten-Ede',
    description: 'Hole ein heißes Morphium-Paket aus dem St. Mercy Hospital und bring es zu Ede.',
    baseCash: 920,
    basePoints: 160,
    wantedGain: 15,
    baseTurns: 5,
    minTrust: 3,
    riskCheck: 'police_control',
    buildStages: () => [
      {
        locationId: 'hospital',
        actionLabel: 'Klinik-Paket an der Hintertür übernehmen',
        summaryText: 'Paket im St. Mercy Hospital holen',
      },
      {
        locationId: 'forger',
        actionLabel: 'Paket an Blüten-Ede übergeben',
        summaryText: 'Paket zu Blüten-Ede bringen',
      },
    ],
  },
  {
    id: 'pawn_courier',
    category: 'smuggle',
    title: 'Pfand-Kurier',
    client: 'Kredit-Hai Tony',
    description: 'Hole eine verpfändete Uhr bei Tiffany ab und bring sie Tony (+1 Rd. Kreditfrist).',
    baseCash: 720,
    basePoints: 125,
    wantedGain: 7,
    baseTurns: 5,
    minTrust: 1,
    bonusLoanGrace: 1,
    buildStages: () => [
      {
        locationId: 'jeweler',
        actionLabel: 'Verpfändete Uhr bei Tiffany abholen',
        summaryText: 'Uhr beim Juwelier abholen',
      },
      {
        locationId: 'loanshark',
        actionLabel: 'Uhr an Kredit-Hai Tony übergeben',
        summaryText: 'Uhr bei Kredit-Hai Tony abgeben',
      },
    ],
  },

  // === 3. INKASSO & EINSCHÜCHTERUNG ===
  {
    id: 'debt_collect',
    category: 'extort',
    title: 'Schulden eintreiben',
    client: 'Hinterzimmer-Buchmacher',
    description: 'Ein säumiger Kunde drückt sich vor der Zahlung. Wähle vor Ort deine Methode.',
    baseCash: 560,
    basePoints: 105,
    wantedGain: 8,
    baseTurns: 4,
    minTrust: 0,
    choiceKind: 'debt',
    buildStages: (pick) => {
      const target: LocationId = pick % 2 === 0 ? 'shops' : 'hotel';
      return [
        {
          locationId: target,
          actionLabel: 'Schuldner zur Rede stellen',
          summaryText:
            target === 'shops'
              ? 'Schuldner in Maxwell St. Läden aufsuchen'
              : 'Schuldner im Hotel Palace aufsuchen',
        },
      ];
    },
  },
  {
    id: 'intimidate_witness',
    category: 'extort',
    title: 'Zeugen einschüchtern',
    client: 'Syndikat-Anwalt',
    description: 'Überzeuge einen Kronzeugen, sein Gedächtnis zu verlieren (-10% Fahndung).',
    baseCash: 580,
    basePoints: 115,
    wantedGain: 4,
    wantedReduce: 10,
    baseTurns: 4,
    minTrust: 1,
    choiceKind: 'witness',
    buildStages: (pick) => {
      const target: LocationId = pick % 2 === 0 ? 'cityhall' : 'subway';
      return [
        {
          locationId: target,
          actionLabel: 'Kronzeugen abfangen (-10% Fahndung)',
          summaryText:
            target === 'cityhall'
              ? 'Zeugen vor dem Rathaus abfangen'
              : 'Zeugen in der U-Bahn abfangen',
        },
      ];
    },
  },
  {
    id: 'weapons_escort',
    category: 'extort',
    title: 'Waffen-Eskorte',
    client: 'Waffen-Joe',
    description: 'Bringe eine Kiste Eisenware sicher zur Union Station. Vorsicht vor Rivalen!',
    baseCash: 860,
    basePoints: 150,
    wantedGain: 12,
    baseTurns: 5,
    minTrust: 3,
    riskCheck: 'ambush',
    buildStages: () => [
      {
        locationId: 'weapons',
        actionLabel: 'Waffenkiste bei Waffen-Joe verladen',
        summaryText: 'Kiste bei Waffen-Joe abholen',
      },
      {
        locationId: 'station',
        actionLabel: 'Waffenkiste an der Union Station übergeben',
        summaryText: 'Kiste zur Union Station eskortieren',
      },
    ],
  },

  // === 4. SABOTAGE & SPIONAGE ===
  {
    id: 'steal_police_file',
    category: 'sabotage',
    title: 'Polizei-Akte stehlen',
    client: 'Unbekannter Don',
    description: 'Lass belastende Ermittlungsakten verschwinden. Schleichen oder Bestechen (-20% Fahndung).',
    baseCash: 780,
    basePoints: 155,
    wantedGain: 0,
    wantedReduce: 20,
    baseTurns: 4,
    minTrust: 2,
    choiceKind: 'police_file',
    buildStages: () => [
      {
        locationId: 'police',
        actionLabel: 'In die Asservatenkammer vordringen',
        summaryText: 'Akte im Polizeipräsidium beschaffen',
      },
    ],
  },
  {
    id: 'fake_test_run',
    category: 'sabotage',
    title: 'Blüten-Testlauf',
    client: 'Blüten-Ede',
    description: 'Hole Edes neue Druckprobe ab und wechsle sie unauffällig in den Maxwell St. Läden.',
    baseCash: 640,
    basePoints: 115,
    wantedGain: 10,
    baseTurns: 5,
    minTrust: 0,
    buildStages: () => [
      {
        locationId: 'forger',
        actionLabel: 'Druckprobe bei Blüten-Ede abholen',
        summaryText: 'Druckprobe bei Blüten-Ede holen',
      },
      {
        locationId: 'shops',
        actionLabel: 'Druckprobe in Maxwell St. wechseln',
        summaryText: 'Druckprobe in Maxwell St. einlösen',
      },
    ],
  },
  {
    id: 'disguise_car',
    category: 'sabotage',
    title: 'Fluchtwagen tarnen',
    client: 'Fluchtfahrer Ben',
    description: 'Lass Nummernschilder tauschen & Wagen in Mike’s Autohaus umlackieren (+20% Auto-Zustand).',
    baseCash: 450,
    basePoints: 80,
    wantedGain: 2,
    baseTurns: 3,
    minTrust: 0,
    bonusCarRepair: 20,
    buildStages: () => [
      {
        locationId: 'garage',
        actionLabel: 'Fluchtwagen tarnen & Schilder tauschen',
        summaryText: "Auftrag in Mike's Autohaus erledigen",
      },
    ],
  },
  {
    id: 'shaft_heist',
    category: 'sabotage',
    title: 'Schachtraub-Coup',
    client: 'Meisterdieb Carlo',
    description:
      'Seile dich durch den Lüftungsschacht in den Tresorraum ab, greife den Koffer und zieh dich vor Alarm hoch! (8-Bit Minispiel)',
    baseCash: 1050,
    basePoints: 185,
    wantedGain: 14,
    baseTurns: 5,
    minTrust: 0,
    triggersShaftHeist: true,
    buildStages: (pick) => {
      const target: LocationId = pick % 2 === 0 ? 'jeweler' : 'bank';
      return [
        {
          locationId: target,
          actionLabel:
            target === 'jeweler'
              ? 'Dachluke bei Tiffany öffnen & abseilen (Schachtraub)'
              : 'Dachluke der Chicago Bank öffnen & abseilen (Schachtraub)',
          summaryText:
            target === 'jeweler'
              ? 'Schachtraub bei Juwelier Tiffany'
              : 'Schachtraub in der Chicago Bank',
        },
      ];
    },
  },
];

export const ALL_BAR_JOB_IDS: BarJobId[] = BAR_JOB_TEMPLATES.map((t) => t.id);

export function getBarJobTemplate(id: BarJobId): BarJobTemplate {
  return BAR_JOB_TEMPLATES.find((t) => t.id === id) ?? BAR_JOB_TEMPLATES[0];
}

function drawBarJobId(
  currentBag: BarJobId[],
  lastId: BarJobId | null
): { item: BarJobId; nextBag: BarJobId[] } {
  let bag = currentBag.filter((id) => ALL_BAR_JOB_IDS.includes(id));
  if (bag.length === 0) {
    bag = [...ALL_BAR_JOB_IDS];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (lastId && bag.length > 1 && bag[0] === lastId) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
  }
  const [item, ...rest] = bag;
  return { item, nextBag: rest };
}

export function generateBarJobBoard(
  rankLevel: number,
  currentBag: BarJobId[],
  lastId: BarJobId | null,
  salt = 0
): { offers: BarJobOffer[]; nextBag: BarJobId[]; nextLastId: BarJobId | null } {
  const offers: BarJobOffer[] = [];
  let bag = [...currentBag];
  let prev = lastId;
  const used = new Set<BarJobId>();
  const rankMult = 1 + Math.min(8, rankLevel) * 0.1;

  for (let i = 0; i < BAR_BOARD_SIZE; i++) {
    let drawn = drawBarJobId(bag, prev);
    let guard = 0;
    while (used.has(drawn.item) && guard < 12) {
      drawn = drawBarJobId(drawn.nextBag, drawn.item);
      guard++;
    }
    bag = drawn.nextBag;
    prev = drawn.item;
    used.add(drawn.item);

    const tpl = getBarJobTemplate(drawn.item);
    const stages: BarJobStage[] = tpl.buildStages(salt + i + Math.floor(Math.random() * 10));
    const rewardCash = Math.round((tpl.baseCash * rankMult) / 10) * 10;
    const rewardPoints = Math.round(tpl.basePoints * (1 + Math.min(8, rankLevel) * 0.06));
    offers.push({
      uid: `bj_${Date.now()}_${salt}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      templateId: tpl.id,
      category: tpl.category,
      title: tpl.title,
      client: tpl.client,
      description: tpl.description,
      stages,
      rewardCash,
      rewardPoints,
      wantedGain: tpl.wantedGain,
      wantedReduce: tpl.wantedReduce,
      turnsLimit: tpl.baseTurns,
      minTrust: tpl.minTrust,
      requiresCar: tpl.requiresCar,
      bonusCarRepair: tpl.bonusCarRepair,
      bonusLoanGrace: tpl.bonusLoanGrace,
      choiceKind: tpl.choiceKind,
      riskCheck: tpl.riskCheck,
      triggersShaftHeist: tpl.triggersShaftHeist,
    });
  }

  return { offers, nextBag: bag, nextLastId: prev };
}

export function acceptBarJobOffer(
  offer: BarJobOffer,
  difficulty: TaskDifficulty,
  pickupBar: 'pub_angel' | 'harbor_bar',
  barTrust: number
): ActiveBarJob {
  const diffMult = difficulty === 'easy' ? 1 / 3 : difficulty === 'medium' ? 2 / 3 : 1;
  const trustMult = getBarTrustTier(barTrust).rewardMult;
  const rewardCash = Math.max(50, Math.round((offer.rewardCash * trustMult * diffMult) / 10) * 10);
  const rewardPoints = Math.max(15, Math.round(offer.rewardPoints * trustMult * diffMult));
  return {
    ...offer,
    difficulty,
    pickupBar,
    stageIndex: 0,
    turnsLeft: offer.turnsLimit + (difficulty === 'easy' ? 1 : 0),
    status: 'active',
    rewardCash,
    rewardPoints,
  };
}

export function getActiveBarJobTargetLocation(job: ActiveBarJob): LocationId | null {
  if (job.status === 'return_to_bar') return job.pickupBar;
  const stage = job.stages[job.stageIndex];
  return stage ? stage.locationId : null;
}

export function getPlayerBarJobTargetLocations(player: Player): {
  activeTargets: Set<LocationId>;
  returnTargets: Set<LocationId>;
} {
  const activeTargets = new Set<LocationId>();
  const returnTargets = new Set<LocationId>();
  for (const job of player.activeBarJobs ?? []) {
    const loc = getActiveBarJobTargetLocation(job);
    if (!loc) continue;
    if (job.status === 'return_to_bar') {
      returnTargets.add(loc);
    } else {
      activeTargets.add(loc);
    }
  }
  return { activeTargets, returnTargets };
}

export function tickPlayerBarJobs(player: Player): {
  player: Player;
  expiredTitles: string[];
} {
  const jobs = player.activeBarJobs ?? [];
  if (jobs.length === 0) return { player, expiredTitles: [] };
  const remaining: ActiveBarJob[] = [];
  const expiredTitles: string[] = [];

  for (const job of jobs) {
    const nextLeft = job.turnsLeft - 1;
    if (nextLeft <= 0) {
      expiredTitles.push(job.title);
    } else {
      remaining.push({ ...job, turnsLeft: nextLeft });
    }
  }

  if (expiredTitles.length === 0) {
    return {
      player: { ...player, activeBarJobs: remaining },
      expiredTitles: [],
    };
  }

  const penaltyPts = expiredTitles.length * 40;
  return {
    player: {
      ...player,
      activeBarJobs: remaining,
      barTrust: Math.max(0, (player.barTrust ?? 0) - expiredTitles.length),
      points: Math.max(0, player.points - penaltyPts),
    },
    expiredTitles,
  };
}
