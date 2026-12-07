import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  C64,
  CHICAGO_GRID,
  LOCATIONS,
  MAP_COLS,
  MAP_ROWS,
} from '../game/constants';
import { getPlayerBarJobTargetLocations } from '../game/barJobs';
import { findPath, getReachableTiles } from '../game/engine';
import type { GameState, LocationId } from '../game/types';

interface ChicagoMapCanvasProps {
  state: GameState;
  onTileClick: (x: number, y: number) => void;
  onInspectLocation?: (locId: LocationId | null) => void;
}

const TILE_W = 56;
const TILE_H = 52;
const CANVAS_W = MAP_COLS * TILE_W;
const CANVAS_H = MAP_ROWS * TILE_H;

export const ChicagoMapCanvas: React.FC<ChicagoMapCanvasProps> = ({
  state,
  onTileClick,
  onInspectLocation,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(null);
  const [tick, setTick] = useState(0);

  const activePlayer = state.players[state.currentPlayerIndex];

  const reachable = useMemo(() => {
    if (!activePlayer || activePlayer.isAI || activePlayer.jailTurns > 0) {
      return new Map<string, number>();
    }
    return getReachableTiles(activePlayer.x, activePlayer.y, activePlayer.movesLeft);
  }, [activePlayer]);

  const previewPath = useMemo(() => {
    if (!hoverTile || !activePlayer || activePlayer.isAI || activePlayer.jailTurns > 0) {
      return null;
    }
    const p = findPath(activePlayer.x, activePlayer.y, hoverTile.x, hoverTile.y);
    if (!p || p.length === 0 || p.length > activePlayer.movesLeft) return null;
    return p;
  }, [hoverTile, activePlayer]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 10000);
    }, 140);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = C64.black;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Kacheln zeichnen
    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        const tile = CHICAGO_GRID[y][x];
        const px = x * TILE_W;
        const py = y * TILE_H;
        const isReach = reachable.has(`${x},${y}`);

        if (tile.kind === 'water') {
          ctx.fillStyle = C64.blue;
          ctx.fillRect(px, py, TILE_W, TILE_H);
          // Animierte Lake-Michigan-Wellen
          ctx.fillStyle = C64.cyan;
          const waveShift = ((tick + y * 3) % 8) * 3;
          ctx.fillRect(px + ((8 + waveShift) % (TILE_W - 14)), py + 12, 12, 2);
          ctx.fillRect(px + ((28 + waveShift) % (TILE_W - 16)), py + 32, 14, 2);
          // Kaimauer links
          ctx.fillStyle = C64.lightGrey;
          ctx.fillRect(px, py, 4, TILE_H);
          ctx.fillStyle = C64.darkGrey;
          ctx.fillRect(px + 4, py, 2, TILE_H);
          if (y === 4) {
            ctx.fillStyle = C64.white;
            ctx.font = 'bold 8px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('LAKE', px + 30, py + 22);
            ctx.fillText('MICH.', px + 30, py + 34);
          }
        } else if (tile.kind === 'road') {
          ctx.fillStyle = '#2B2B2B';
          ctx.fillRect(px, py, TILE_W, TILE_H);
          // Bordstein-Raster
          ctx.fillStyle = '#3B3B3B';
          ctx.fillRect(px, py, TILE_W, 1);
          ctx.fillRect(px, py, 1, TILE_H);
          // Fahrbahnmarkierung
          ctx.fillStyle = C64.midGrey;
          const horiz =
            (x > 0 && CHICAGO_GRID[y][x - 1].kind === 'road') ||
            (x < MAP_COLS - 1 && CHICAGO_GRID[y][x + 1].kind === 'road');
          const vert =
            (y > 0 && CHICAGO_GRID[y - 1][x].kind === 'road') ||
            (y < MAP_ROWS - 1 && CHICAGO_GRID[y + 1][x].kind === 'road');
          if (horiz && !vert) {
            ctx.fillRect(px + 10, py + TILE_H / 2 - 1, 12, 2);
            ctx.fillRect(px + 34, py + TILE_H / 2 - 1, 12, 2);
          } else if (vert && !horiz) {
            ctx.fillRect(px + TILE_W / 2 - 1, py + 8, 2, 12);
            ctx.fillRect(px + TILE_W / 2 - 1, py + 30, 2, 12);
          } else if (horiz && vert) {
            ctx.fillStyle = '#4A4A4A';
            ctx.fillRect(px + TILE_W / 2 - 2, py + TILE_H / 2 - 2, 4, 4);
          }
          if (isReach && !(activePlayer.x === x && activePlayer.y === y)) {
            ctx.fillStyle = 'rgba(237, 241, 113, 0.14)';
            ctx.fillRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
          }
        } else if (tile.kind === 'park') {
          ctx.fillStyle = C64.green;
          ctx.fillRect(px, py, TILE_W, TILE_H);
          // Pixel-Bäume
          ctx.fillStyle = C64.brown;
          ctx.fillRect(px + 14, py + 26, 4, 8);
          ctx.fillRect(px + 38, py + 30, 4, 8);
          ctx.fillStyle = C64.lightGreen;
          ctx.fillRect(px + 9, py + 15, 14, 12);
          ctx.fillRect(px + 33, py + 19, 14, 12);
          ctx.fillStyle = '#2A6325';
          ctx.fillRect(px + 11, py + 23, 10, 4);
          ctx.fillRect(px + 35, py + 27, 10, 4);
          if (isReach) {
            ctx.strokeStyle = C64.yellow;
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
          }
        } else if (tile.kind === 'rail') {
          ctx.fillStyle = '#302820';
          ctx.fillRect(px, py, TILE_W, TILE_H);
          ctx.fillStyle = C64.brown;
          for (let rx = 4; rx < TILE_W; rx += 8) {
            ctx.fillRect(px + rx, py + 14, 3, 24);
          }
          ctx.fillStyle = C64.lightGrey;
          ctx.fillRect(px, py + 18, TILE_W, 2);
          ctx.fillRect(px, py + 32, TILE_W, 2);
        } else if (tile.kind === 'block') {
          // Hintergrund-Wohnblock
          ctx.fillStyle = '#1E1E24';
          ctx.fillRect(px, py, TILE_W, TILE_H);
          ctx.fillStyle = C64.darkGrey;
          ctx.fillRect(px + 4, py + 4, TILE_W - 8, TILE_H - 8);
          ctx.fillStyle = '#2D2D34';
          ctx.fillRect(px + 6, py + 6, TILE_W - 12, TILE_H - 12);
          ctx.fillStyle = '#605B35';
          ctx.fillRect(px + 12, py + 14, 6, 5);
          ctx.fillRect(px + 24, py + 14, 6, 5);
          ctx.fillRect(px + 36, py + 14, 6, 5);
          ctx.fillRect(px + 12, py + 28, 6, 5);
          ctx.fillRect(px + 36, py + 28, 6, 5);
        } else if (tile.kind === 'building' && tile.locationId) {
          drawBuildingTile(ctx, tile.locationId, px, py, state, isReach, tick);
        }
      }
    }

    // 2. Pfad-Vorschau beim Hover
    if (previewPath && previewPath.length > 0) {
      ctx.fillStyle = C64.yellow;
      for (const step of previewPath) {
        const cx = step.x * TILE_W + TILE_W / 2;
        const cy = step.y * TILE_H + TILE_H / 2;
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
      }
    }

    // 3. Hover-Rahmen
    if (hoverTile) {
      const hx = hoverTile.x * TILE_W;
      const hy = hoverTile.y * TILE_H;
      const ok = reachable.has(`${hoverTile.x},${hoverTile.y}`);
      ctx.strokeStyle = ok ? C64.yellow : C64.lightGrey;
      ctx.lineWidth = 2;
      ctx.strokeRect(hx + 1, hy + 1, TILE_W - 2, TILE_H - 2);
    }

    // 4. Polizei-Streife Sprite
    if (state.police.active) {
      const px = state.police.x * TILE_W + 10;
      const py = state.police.y * TILE_H + 16;
      ctx.fillStyle = C64.blue;
      ctx.fillRect(px, py + 4, 36, 12);
      ctx.fillStyle = C64.white;
      ctx.fillRect(px + 8, py, 20, 6);
      ctx.fillRect(px, py + 9, 36, 2);
      // Blinklicht
      const flash = Math.floor(tick / 2) % 2 === 0;
      ctx.fillStyle = flash ? C64.lightRed : C64.cyan;
      ctx.fillRect(px + 15, py - 4, 6, 4);
      // Räder
      ctx.fillStyle = C64.black;
      ctx.fillRect(px + 4, py + 14, 7, 4);
      ctx.fillRect(px + 25, py + 14, 7, 4);
      ctx.fillStyle = C64.white;
      ctx.font = 'bold 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COP', px + 18, py + 26);
    }

    // 5. Geldtransporter Sprite (falls aktiv)
    if (state.armoredCar.active) {
      const ax = state.armoredCar.x * TILE_W + 8;
      const ay = state.armoredCar.y * TILE_H + 14;
      const pulse = Math.floor(tick / 3) % 2 === 0;
      ctx.fillStyle = pulse ? C64.yellow : C64.lightGreen;
      ctx.fillRect(ax - 2, ay - 2, 44, 22);
      ctx.fillStyle = C64.darkGrey;
      ctx.fillRect(ax, ay, 40, 18);
      ctx.fillStyle = C64.yellow;
      ctx.font = 'bold 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('$$$', ax + 20, ay + 13);
      ctx.fillStyle = C64.black;
      ctx.fillRect(ax + 4, ay + 16, 7, 4);
      ctx.fillRect(ax + 29, ay + 16, 7, 4);
    }

    // 5b. Temporäre Polizei-Straßensperre
    if (state.roadblock?.active) {
      const rx = state.roadblock.x * TILE_W + 6;
      const ry = state.roadblock.y * TILE_H + 18;
      ctx.fillStyle = C64.red;
      ctx.fillRect(rx, ry, 44, 12);
      ctx.fillStyle = C64.white;
      ctx.fillRect(rx + 4, ry, 8, 12);
      ctx.fillRect(rx + 18, ry, 8, 12);
      ctx.fillRect(rx + 32, ry, 8, 12);
      ctx.fillStyle = C64.yellow;
      ctx.font = 'bold 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SPERRE', rx + 22, ry + 22);
    }

    // 5c. Bar-Auftrags-Zielmarker (! = Zielort, ✓ = Rückkehr in Bar für +25% Bonus)
    const curPl = state.players[state.currentPlayerIndex];
    if (curPl && !curPl.isAI && (curPl.activeBarJobs?.length ?? 0) > 0) {
      const { activeTargets, returnTargets } = getPlayerBarJobTargetLocations(curPl);
      const pulse = Math.floor(tick / 4) % 2 === 0;
      const drawBadge = (locId: LocationId, symbol: string, color: string) => {
        const loc = LOCATIONS[locId];
        if (!loc) return;
        const bx = loc.x * TILE_W + TILE_W - 15;
        const by = loc.y * TILE_H + 3 + (pulse ? 0 : -2);
        ctx.fillStyle = C64.black;
        ctx.fillRect(bx - 1, by - 1, 14, 14);
        ctx.fillStyle = pulse ? color : C64.white;
        ctx.fillRect(bx, by, 12, 12);
        ctx.fillStyle = C64.black;
        ctx.font = 'bold 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(symbol, bx + 6, by + 10);
      };
      activeTargets.forEach((id) => drawBadge(id, '!', C64.yellow));
      returnTargets.forEach((id) => {
        if (!activeTargets.has(id)) drawBadge(id, '✓', C64.lightGreen);
      });
    }

    // 6. Spieler-Figuren / Autos
    state.players.forEach((p, idx) => {
      if (!p.alive) return;
      const sameTilePlayers = state.players.filter(
        (other) => other.alive && other.x === p.x && other.y === p.y
      );
      const slot = sameTilePlayers.findIndex((o) => o.id === p.id);
      const offsetX = sameTilePlayers.length > 1 ? (slot % 2 === 0 ? -10 : 10) : 0;
      const offsetY = sameTilePlayers.length > 2 ? (slot < 2 ? -8 : 8) : 0;

      const cx = p.x * TILE_W + TILE_W / 2 + offsetX;
      const cy = p.y * TILE_H + TILE_H / 2 + offsetY;
      const isCurrent = idx === state.currentPlayerIndex;

      // Aktiver Spieler Blink-Rahmen
      if (isCurrent && Math.floor(tick / 3) % 2 === 0) {
        ctx.strokeStyle = C64.white;
        ctx.lineWidth = 2;
        ctx.strokeRect(
          p.x * TILE_W + 2,
          p.y * TILE_H + 2,
          TILE_W - 4,
          TILE_H - 4
        );
      }

      if (p.carId && p.carCondition > 15) {
        // Kleines Gangster-Auto Sprite
        ctx.fillStyle = C64.black;
        ctx.fillRect(cx - 13, cy - 7, 26, 14);
        ctx.fillStyle = p.color;
        ctx.fillRect(cx - 11, cy - 5, 22, 10);
        ctx.fillStyle = C64.black;
        ctx.fillRect(cx - 6, cy - 3, 12, 6);
        ctx.fillStyle = C64.white;
        ctx.font = 'bold 8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(p.id + 1), cx, cy + 3);
      } else {
        // Gangster mit Fedora-Hut
        ctx.fillStyle = C64.black;
        ctx.fillRect(cx - 10, cy - 10, 20, 20);
        ctx.fillStyle = p.color;
        ctx.fillRect(cx - 8, cy - 8, 16, 16);
        // Hut-Streifen
        ctx.fillStyle = C64.black;
        ctx.fillRect(cx - 7, cy - 5, 14, 3);
        ctx.fillStyle = C64.black;
        ctx.font = 'bold 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(p.id + 1), cx, cy + 6);
      }
    });
  }, [state, reachable, previewPath, hoverTile, tick, activePlayer]);

  const getTileFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const x = Math.floor(((e.clientX - rect.left) * scaleX) / TILE_W);
    const y = Math.floor(((e.clientY - rect.top) * scaleY) / TILE_H);
    if (x < 0 || y < 0 || x >= MAP_COLS || y >= MAP_ROWS) return null;
    return { x, y };
  };

  return (
    <div className="relative w-full select-none bg-black border-2 border-[#706DEB]">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-auto block pixelated cursor-pointer touch-manipulation"
        onMouseMove={(e) => {
          const t = getTileFromEvent(e);
          setHoverTile(t);
          if (onInspectLocation) {
            const loc = t ? CHICAGO_GRID[t.y][t.x].locationId ?? null : null;
            onInspectLocation(loc);
          }
        }}
        onMouseLeave={() => {
          setHoverTile(null);
          onInspectLocation?.(null);
        }}
        onClick={(e) => {
          const t = getTileFromEvent(e);
          if (t) onTileClick(t.x, t.y);
        }}
      />
    </div>
  );
};

function drawBuildingTile(
  ctx: CanvasRenderingContext2D,
  locId: LocationId,
  px: number,
  py: number,
  state: GameState,
  isReach: boolean,
  tick: number
) {
  const loc = LOCATIONS[locId];
  const terr = state.territories[locId];

  // Grundfläche & Schatten
  ctx.fillStyle = '#141418';
  ctx.fillRect(px, py, TILE_W, TILE_H);
  ctx.fillStyle = loc.accent;
  ctx.fillRect(px + 3, py + 4, TILE_W - 6, TILE_H - 8);
  ctx.fillStyle = '#181822';
  ctx.fillRect(px + 5, py + 11, TILE_W - 10, TILE_H - 17);

  // Farbiges Dach / Schild
  ctx.fillStyle = loc.color;
  ctx.fillRect(px + 3, py + 4, TILE_W - 6, 8);

  // Charakteristisches Pixel-Symbol im Gebäude
  const cx = px + TILE_W / 2;
  const cy = py + 25;
  ctx.fillStyle = loc.color;
  if (locId === 'bank') {
    ctx.fillRect(px + 10, py + 15, 4, 15);
    ctx.fillRect(px + 20, py + 15, 4, 15);
    ctx.fillRect(px + 32, py + 15, 4, 15);
    ctx.fillRect(px + 42, py + 15, 4, 15);
    ctx.fillStyle = C64.white;
    ctx.font = 'bold 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$', cx, cy + 2);
  } else if (locId === 'hospital') {
    ctx.fillStyle = C64.red;
    ctx.fillRect(cx - 3, py + 14, 6, 16);
    ctx.fillRect(cx - 8, py + 19, 16, 6);
  } else if (locId === 'police') {
    const flash = Math.floor(tick / 3) % 2 === 0;
    ctx.fillStyle = flash ? C64.lightRed : C64.cyan;
    ctx.fillRect(cx - 4, py + 13, 8, 4);
    ctx.fillStyle = C64.lightBlue;
    ctx.fillRect(cx - 9, py + 19, 18, 9);
  } else if (locId === 'casino') {
    const blink = Math.floor(tick / 4) % 2 === 0;
    ctx.fillStyle = blink ? C64.yellow : C64.lightRed;
    ctx.font = 'bold 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♠♥', cx, cy + 2);
  } else if (locId === 'weapons') {
    ctx.fillStyle = C64.lightGrey;
    ctx.fillRect(px + 14, py + 19, 24, 4);
    ctx.fillStyle = C64.orange;
    ctx.fillRect(px + 12, py + 21, 7, 7);
    ctx.fillRect(px + 25, py + 23, 5, 5);
  } else if (locId === 'garage') {
    ctx.fillStyle = C64.cyan;
    ctx.fillRect(px + 14, py + 20, 28, 7);
    ctx.fillRect(px + 20, py + 16, 16, 5);
    ctx.fillStyle = C64.white;
    ctx.fillRect(px + 17, py + 26, 5, 3);
    ctx.fillRect(px + 34, py + 26, 5, 3);
  } else if (locId === 'jeweler') {
    ctx.fillStyle = C64.white;
    ctx.fillRect(cx - 6, py + 18, 12, 4);
    ctx.fillStyle = C64.cyan;
    ctx.fillRect(cx - 4, py + 22, 8, 4);
    ctx.fillRect(cx - 2, py + 26, 4, 2);
  } else if (locId === 'cityhall') {
    ctx.fillStyle = C64.yellow;
    ctx.fillRect(cx - 6, py + 14, 12, 5);
    ctx.fillStyle = C64.white;
    ctx.fillRect(px + 12, py + 19, 32, 10);
  } else {
    // Fenster / Deko
    ctx.fillStyle = C64.yellow;
    ctx.fillRect(px + 12, py + 17, 7, 6);
    ctx.fillRect(px + 24, py + 17, 7, 6);
    ctx.fillRect(px + 37, py + 17, 7, 6);
  }

  // Gebäudename unten (gestochen scharf)
  ctx.fillStyle = C64.black;
  ctx.fillRect(px + 3, py + TILE_H - 14, TILE_W - 6, 11);
  ctx.fillStyle = isReach ? C64.yellow : C64.white;
  ctx.font = 'bold 8.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(loc.shortName, cx, py + TILE_H - 6);

  // Hotkey oben links im Dach
  ctx.fillStyle = C64.black;
  ctx.font = 'bold 7.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(loc.hotkey, px + 6, py + 11);

  // Gebiets-Flagge (Schutzgeld / Eigentum)
  if (terr) {
    const owner = state.players.find((p) => p.id === terr.ownerId);
    if (owner) {
      ctx.fillStyle = owner.color;
      ctx.fillRect(px + TILE_W - 14, py + 4, 11, 8);
      ctx.fillStyle = C64.black;
      ctx.font = 'bold 7px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(terr.type === 'owned' ? '★' : 'S', px + TILE_W - 8.5, py + 10.5);
    }
  }

  // Erreichbar-Rahmen
  if (isReach) {
    ctx.strokeStyle = C64.yellow;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 2, py + 3, TILE_W - 4, TILE_H - 6);
  }
}
