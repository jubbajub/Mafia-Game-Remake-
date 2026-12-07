import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney, hasSpecialist } from '../game/engine';
import type { HeistApproach, HeistPlanState, Player } from '../game/types';

interface HeistPlannerModalProps {
  plan: HeistPlanState;
  player: Player;
  bribeDiscount: boolean;
  onSelect: (approach: HeistApproach) => void;
  onCancel: () => void;
}

export const HeistPlannerModal: React.FC<HeistPlannerModalProps> = ({
  plan,
  player,
  bribeDiscount,
  onSelect,
  onCancel,
}) => {
  const hasSafe = hasSpecialist(player, 'safecracker');
  const hasLawyer = hasSpecialist(player, 'lawyer');
  const hasDriver = hasSpecialist(player, 'driver');

  const rawBribe = plan.bribeCost;
  const discountMult = (hasLawyer ? 0.7 : 1) * (bribeDiscount ? 0.75 : 1);
  const bribeCost = Math.max(80, Math.round(rawBribe * discountMult));
  const isCar = plan.target === 'car_theft';
  const isArmored = plan.target === 'armored';

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Überfall planen"
    >
      <div className="w-full max-w-lg bg-[#0E0E1A] border-2 border-[#EDF171] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#813338] border-b-2 border-[#EDF171] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-c64 text-xs text-[#EDF171]">COUP PLANEN</h2>
            <p className="text-xs text-white mt-0.5">{plan.title}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onCancel();
            }}
            className="min-h-[38px] px-3 bg-black text-white border border-white text-xs font-bold cursor-pointer"
          >
            ABBRUCH
          </button>
        </div>

        <div className="p-4 flex flex-col gap-3 text-xs sm:text-sm">
          <div className="bg-black border border-[#4A4A4A] p-3 flex flex-wrap justify-between gap-2 text-xs">
            <span>{plan.subtitle}</span>
            {!isCar && (
              <span className="text-[#A9FF9F] font-bold">
                Beute: {formatMoney(plan.baseLootMin)}–{formatMoney(plan.baseLootMax)}
              </span>
            )}
          </div>

          {(hasSafe || hasDriver || hasLawyer) && (
            <div className="text-[11px] text-[#75CEC8] bg-[#121226] border border-[#2E2C9B] px-3 py-1.5">
              Aktive Crew-Boni:{' '}
              {[
                hasSafe && 'Safeknacker (+Zone/+20% Beute)',
                hasDriver && 'Fluchtfahrer (+1 Schild)',
                hasLawyer && 'Consigliere (-30% Schmiergeld)',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}

          {/* Option 1: Leise / Minispiel */}
          {!isArmored && (
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onSelect('stealth');
              }}
              className="w-full text-left p-3.5 bg-[#121226] hover:bg-[#2E2C9B] border-2 border-[#75CEC8] cursor-pointer transition-colors"
            >
              <div className="font-c64 text-[11px] text-[#75CEC8]">
                1. LEISE &amp; PRÄZISE ({isCar ? 'KURZSCHLIESSEN' : 'SCHLEICH-EINBRUCH → TRESOR'})
              </div>
              <div className="text-xs text-[#D4D4D8] mt-1">
                {isCar
                  ? '4-Kabel-Sequenz merken & lautlos starten. Weniger Fahndung.'
                  : 'Weiche Wachen & Kameras aus (Stromkasten optional!), knacke dann den Tresor. Bei Alarm: Schießerei.'}
              </div>
            </button>
          )}

          {/* Option 2: Bestechung / Hintertür */}
          <button
            type="button"
            disabled={player.cash < bribeCost}
            onClick={() => {
              sidAudio.cash();
              onSelect('bribe');
            }}
            className={`w-full text-left p-3.5 border-2 transition-colors ${
              player.cash >= bribeCost
                ? 'bg-[#1D170E] hover:bg-[#8E5029] border-[#EDF171] cursor-pointer'
                : 'bg-[#17171d] border-[#3a3a45] opacity-60 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-c64 text-[11px] text-[#EDF171]">
                {isArmored ? '1.' : '2.'} BESTECHUNG / HINTERTÜR
              </span>
              <span className="text-xs font-bold text-[#EDF171]">
                {formatMoney(bribeCost)}
              </span>
            </div>
            <div className="text-xs text-[#D4D4D8] mt-1">
              {isCar
                ? 'Wachmann wegschauen lassen: nur 3 Kabel statt 4 & halbe Fahndung.'
                : isArmored
                ? 'Insider liefert Route: Eskorte 30% schwächer & weniger Fahndung.'
                : 'Nachtwächter schmieren: breitere Tresor-Zone, langsameres Schloss & weniger Alarm.'}
            </div>
          </button>

          {/* Option 3: Brachial / Frontal */}
          {!isCar && (
            <button
              type="button"
              onClick={() => {
                sidAudio.siren();
                onSelect('brutal');
              }}
              className="w-full text-left p-3.5 bg-[#2A1114] hover:bg-[#813338] border-2 border-[#C46C71] cursor-pointer transition-colors"
            >
              <div className="font-c64 text-[11px] text-[#C46C71]">
                {isArmored ? '2.' : '3.'} BRACHIAL &amp; FRONTAL (+20% BEUTE!)
              </div>
              <div className="text-xs text-[#D4D4D8] mt-1">
                Sofortige Schießerei gegen volle Wachen — aber +20% Extra-Beute und +Fluchtjagd!
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
