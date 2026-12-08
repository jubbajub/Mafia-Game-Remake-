// Priorisierter Szenen-Resolver: ordnet jeden Spielzustand exakt einer Musik- & Ambient-Szene zu

import type { CampaignChapterDef, GameState, LocationId } from '../game/types';
import type { AmbientKind, MusicSceneId } from './sidTracks';

export interface ResolvedAudioScene {
  scene: MusicSceneId;
  ambient?: AmbientKind;
}

export interface SceneResolverInput {
  booted: boolean;
  gameState: GameState | null;
  showHallOfFame: boolean;
  showEmpire: boolean;
  showCampaign: boolean;
  pendingBossChapter: CampaignChapterDef | null;
  barBoardLoc: 'pub_angel' | 'harbor_bar' | null;
  pendingBarOfferBarId: 'pub_angel' | 'harbor_bar' | null;
}

function resolveLocationScene(loc: LocationId): ResolvedAudioScene {
  switch (loc) {
    case 'pub_angel':
      return { scene: 'speakeasy', ambient: 'speakeasy' };
    case 'harbor_bar':
      return { scene: 'speakeasy', ambient: 'harbor' };
    case 'casino':
      return { scene: 'casino' };
    case 'police':
      return { scene: 'law' };
    case 'loanshark':
    case 'weapons':
    case 'forger':
    case 'subway':
    case 'garage':
      return { scene: 'underworld' };
    case 'bank':
    case 'hotel':
    case 'jeweler':
    case 'cityhall':
    case 'shops':
    case 'station':
    case 'hospital':
      return { scene: 'establishment' };
  }
}

export function resolveAudioScene(input: SceneResolverInput): ResolvedAudioScene {
  const {
    booted,
    gameState,
    showHallOfFame,
    showEmpire,
    showCampaign,
    pendingBossChapter,
    barBoardLoc,
    pendingBarOfferBarId,
  } = input;

  // 1. Boot / Titelbildschirm
  if (!booted || !gameState) {
    if (showHallOfFame) {
      return { scene: 'victory', ambient: 'none' };
    }
    return { scene: 'title' };
  }

  // 2. Endgame-Wahl & Game Over
  if (gameState.endlessChoicePending) {
    return { scene: 'victory', ambient: 'none' };
  }

  if (gameState.phase === 'GAME_OVER') {
    const winner =
      gameState.winnerId !== null
        ? gameState.players.find((pl) => pl.id === gameState.winnerId)
        : undefined;
    if (winner && !winner.isAI) {
      return { scene: 'victory' };
    }
    return { scene: 'defeat' };
  }

  // 3. Scharfschützen-Attentat (höchste Spannung, eigener Minimalismus)
  if (gameState.activeSniper) {
    return { scene: 'sniper' };
  }

  // 4. Gefecht, Verfolgungsjagd, Revierangriff, Boss-Vorbereitung
  if (
    gameState.activeCombat ||
    gameState.activeChase ||
    gameState.activeTurfAttack ||
    pendingBossChapter
  ) {
    return { scene: 'action' };
  }

  // 5. Schmuggel-Boot (Stealth auf Lake Michigan)
  if (gameState.activeBoat) {
    return { scene: 'stealth', ambient: 'harbor' };
  }

  // 6. Einbruch, Tresor, Schachtraub, Ausbruch, Kurzschließen, Presse, Überfall-Planer
  if (
    gameState.activeStealth ||
    gameState.activeSafeCrack ||
    gameState.activeShaftHeist ||
    gameState.activeBreakout ||
    gameState.activeHotwire ||
    gameState.activePress ||
    gameState.activeHeistPlan
  ) {
    return { scene: 'stealth' };
  }

  // 7. Schwurgericht
  if (gameState.activeCourt) {
    return { scene: 'law' };
  }

  // 8. Grand Casino (Roulette, Slots, Black Jack, Poker)
  if (gameState.activeCasino) {
    return { scene: 'casino' };
  }

  // 9. Kneipen-Job & Bar-Auftragsbrett
  if (gameState.activePubJob || barBoardLoc || pendingBarOfferBarId) {
    const isHarbor = barBoardLoc === 'harbor_bar' || pendingBarOfferBarId === 'harbor_bar';
    return {
      scene: 'speakeasy',
      ambient: isHarbor ? 'harbor' : 'speakeasy',
    };
  }

  // 10. Meta-Overlays
  if (showHallOfFame) {
    return { scene: 'victory', ambient: 'none' };
  }
  if (showEmpire || showCampaign) {
    return { scene: 'underworld' };
  }

  // 11. Betretener Ort in Chicago
  if (gameState.activeLocation) {
    return resolveLocationScene(gameState.activeLocation);
  }

  // 12. Stadtkarte (dynamisch nach Gefängnis, Eskalation, Fahndung & Bandenkrieg)
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  if (activePlayer && activePlayer.jailTurns > 0) {
    return { scene: 'law' };
  }

  const hasActiveWar = Object.values(gameState.relations ?? {}).some(
    (r) => r.status === 'war'
  );
  if (
    gameState.escalation >= 3 ||
    (activePlayer && activePlayer.wanted >= 60) ||
    hasActiveWar
  ) {
    return { scene: 'city_heat' };
  }

  return { scene: 'city_calm' };
}
