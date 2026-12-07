import React, { useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { drawShootoutScene } from '../canvas/pixelArt';
import { formatMoney, getCombatPower, getWeapon } from '../game/engine';
import type { CombatState, Player } from '../game/types';

interface ShootoutModalProps {
  player: Player;
  combat: CombatState;
  onAction: (action: 'fire' | 'cover' | 'dynamite' | 'flee', accuracyMultiplier: number) => void;
  onFinish: () => void;
}

export const ShootoutModal: React.FC<ShootoutModalProps> = ({
  player,
  combat,
  onAction,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cursor, setCursor] = useState(50);
  const dirRef = useRef(1);
  const [playerFlash, setPlayerFlash] = useState(false);
  const [enemyFlash, setEnemyFlash] = useState(false);
  const [boomFlash, setBoomFlash] = useState(false);

  const weapon = getWeapon(player.weaponId);

  // Bewegliches 8-Bit Fadenkreuz (Timing-Balken für kritische Treffer)
  useEffect(() => {
    if (combat.finished) return;
    const id = window.setInterval(() => {
      setCursor((prev) => {
        let next = prev + dirRef.current * 4.5;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 35);
    return () => window.clearInterval(id);
  }, [combat.finished]);

  // VIC-II animierte Schießerei-Szene
  useEffect(() => {
    let tick = 0;
    const render = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      drawShootoutScene(
        ctx,
        tick,
        playerFlash,
        enemyFlash,
        boomFlash,
        combat.enemy.type
      );
      tick += 1;
    };
    render();
    const id = window.setInterval(render, 60);
    return () => window.clearInterval(id);
  }, [playerFlash, enemyFlash, boomFlash, combat.enemy.type]);

  const computeAccuracy = () => {
    const dist = Math.abs(cursor - 50);
    if (dist <= 9) return 1.5; // Volltreffer!
    if (dist <= 22) return 1.15;
    if (dist <= 36) return 0.85;
    return 0.55;
  };

  const trigger = (action: 'fire' | 'cover' | 'dynamite' | 'flee') => {
    if (combat.finished) return;
    const acc = computeAccuracy();
    if (action === 'fire') {
      sidAudio.gunshot(player.weaponId === 'tommy');
      setPlayerFlash(true);
      window.setTimeout(() => setPlayerFlash(false), 180);
    } else if (action === 'dynamite') {
      sidAudio.explosion();
      setBoomFlash(true);
      window.setTimeout(() => setBoomFlash(false), 260);
    } else {
      sidAudio.keyClick();
    }

    if (action !== 'flee') {
      window.setTimeout(() => {
        setEnemyFlash(true);
        window.setTimeout(() => setEnemyFlash(false), 150);
      }, 210);
    }

    onAction(action, acc);
  };

  const playerHpPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
  const enemyHpPct = Math.max(0, Math.round((combat.enemy.hp / combat.enemy.maxHp) * 100));

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Schießerei"
    >
      <div className="w-full max-w-2xl bg-[#0D0D16] border-2 border-[#C46C71] text-white flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 bg-[#813338] border-b-2 border-[#C46C71] flex items-center justify-between">
          <span className="font-c64 text-xs sm:text-sm text-[#EDF171]">
            SCHIESSEREI! · RUNDE {combat.round}
          </span>
          <span className="font-term text-xs text-white">
            Beute: {formatMoney(combat.enemy.rewardCash)}
          </span>
        </div>

        {/* Canvas */}
        <div className="bg-black border-b-2 border-[#4A4A4A]">
          <canvas
            ref={canvasRef}
            width={160}
            height={64}
            className="w-full h-36 sm:h-44 object-cover block pixelated"
          />
        </div>

        {/* HP-Balken */}
        <div className="grid grid-cols-2 gap-4 p-4 bg-black border-b border-[#4A4A4A] font-term text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <strong style={{ color: player.color }}>{player.name}</strong>
              <span>
                {player.hp}/{player.maxHp} HP
              </span>
            </div>
            <div className="h-3 bg-[#2B2B2B] border border-[#7B7B7B]">
              <div
                className="h-full bg-[#56AC4D] transition-all duration-150"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#B2B2B2] mt-1">
              {weapon.name} · Bande: {player.gangCount} · ATK {getCombatPower(player)}
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <strong className="text-[#C46C71] truncate">{combat.enemy.name}</strong>
              <span>
                {Math.max(0, combat.enemy.hp)}/{combat.enemy.maxHp} HP
              </span>
            </div>
            <div className="h-3 bg-[#2B2B2B] border border-[#7B7B7B]">
              <div
                className="h-full bg-[#C46C71] transition-all duration-150"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#B2B2B2] mt-1">
              Feuerkraft: {combat.enemy.power}
            </div>
          </div>
        </div>

        {/* Timing-Fadenkreuz */}
        {!combat.finished && (
          <div className="px-4 pt-3 pb-1">
            <div className="flex justify-between text-[11px] font-term text-[#B2B2B2] mb-1">
              <span>ZIEL-TIMING (Mitte = 1,5x Volltreffer!)</span>
              <span className="text-[#EDF171]">
                {Math.abs(cursor - 50) <= 9 ? 'KRITISCH!' : 'ZIELEN...'}
              </span>
            </div>
            <div className="relative h-5 bg-black border border-[#706DEB] overflow-hidden">
              <div
                className="absolute inset-y-0 bg-[#56AC4D]/40"
                style={{ left: '28%', width: '44%' }}
              />
              <div
                className="absolute inset-y-0 bg-[#EDF171]/70"
                style={{ left: '41%', width: '18%' }}
              />
              <div
                className="absolute inset-y-0 w-1.5 bg-white"
                style={{ left: `calc(${cursor}% - 3px)` }}
              />
            </div>
          </div>
        )}

        {/* Kampflog */}
        <div className="p-4 max-h-32 overflow-y-auto font-term text-xs flex flex-col gap-1 text-[#B2B2B2]">
          {combat.log.map((line, i) => (
            <div key={i} className={i === 0 ? 'text-[#EDF171] font-semibold' : ''}>
              &gt; {line}
            </div>
          ))}
        </div>

        {/* Aktions-Buttons */}
        <div className="p-4 pt-0">
          {!combat.finished ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => trigger('fire')}
                className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border-2 border-white cursor-pointer"
              >
                FEUERN!
              </button>
              <button
                type="button"
                onClick={() => trigger('cover')}
                className="min-h-[48px] bg-[#2E2C9B] hover:bg-[#706DEB] text-white font-term text-xs font-bold border border-[#706DEB] cursor-pointer"
              >
                DECKUNG (+DEF)
              </button>
              <button
                type="button"
                disabled={player.dynamite <= 0}
                onClick={() => trigger('dynamite')}
                className={`min-h-[48px] font-term text-xs font-bold border ${
                  player.dynamite > 0
                    ? 'bg-[#8E5029] hover:bg-[#EDF171] hover:text-black text-white border-[#EDF171] cursor-pointer'
                    : 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                }`}
              >
                DYNAMIT ({player.dynamite})
              </button>
              <button
                type="button"
                onClick={() => trigger('flee')}
                className="min-h-[48px] bg-black hover:bg-[#4A4A4A] text-[#75CEC8] font-term text-xs font-bold border border-[#75CEC8] cursor-pointer"
              >
                FLUCHT
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onFinish();
              }}
              className="w-full min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
            >
              {combat.outcome === 'win'
                ? 'BEUTE EINSTECKEN & WEITER'
                : combat.outcome === 'fled'
                ? 'ENTKOMMEN — WEITER'
                : combat.outcome === 'arrested'
                ? 'VERHAFTET — ZUM GERICHT'
                : 'WEITER'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
