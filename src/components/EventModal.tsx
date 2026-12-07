import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { LOCATIONS } from '../game/constants';
import { formatMoney, getCombatPower } from '../game/engine';
import type { Player, RandomEventState, TurfAttackState } from '../game/types';

interface EventModalProps {
  event: RandomEventState;
  player: Player;
  onChoose: (choiceId: string) => void;
  onClose: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  event,
  player,
  onChoose,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
    >
      <div className="w-full max-w-lg bg-[#0E0E1A] border-2 border-[#75CEC8] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#75CEC8]">
          <div className="text-[11px] text-[#75CEC8] tracking-wide">{event.kicker}</div>
          <h2 className="font-c64 text-xs sm:text-sm text-[#EDF171] mt-1">
            {event.title}
          </h2>
        </div>

        <div className="p-5 flex flex-col gap-4 text-sm">
          <p className="text-[#E4E4E7] leading-relaxed">{event.description}</p>

          <div className="text-xs text-[#B2B2B2] bg-black border border-[#4A4A4A] px-3 py-1.5 flex justify-between">
            <span>
              Bar: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong>
            </span>
            <span>
              Fahndung: <strong className="text-[#EDF171]">{player.wanted}%</strong>
            </span>
          </div>

          {!event.resolvedText ? (
            <div className="flex flex-col gap-2">
              {event.choices.map((ch) => {
                const cantAfford = Boolean(ch.minCash && player.cash < ch.minCash);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={cantAfford}
                    onClick={() => {
                      sidAudio.keyClick();
                      onChoose(ch.id);
                    }}
                    className={`min-h-[48px] text-left px-3.5 py-2.5 border transition-colors ${
                      cantAfford
                        ? 'bg-[#17171d] border-[#3a3a45] text-[#6a6a75] cursor-not-allowed'
                        : 'bg-black hover:bg-[#2E2C9B] border-[#706DEB] text-white cursor-pointer'
                    }`}
                  >
                    <div className="font-semibold text-xs sm:text-sm text-[#EDF171]">
                      {ch.label}
                    </div>
                    <div className="text-[11px] text-[#B2B2B2] mt-0.5">{ch.hint}</div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                className={`p-3 border text-xs sm:text-sm font-semibold ${
                  event.resolvedTone === 'good'
                    ? 'bg-[#193A18] border-[#A9FF9F] text-[#A9FF9F]'
                    : event.resolvedTone === 'bad'
                    ? 'bg-[#3D171A] border-[#C46C71] text-[#C46C71]'
                    : 'bg-[#1B1B36] border-[#EDF171] text-[#EDF171]'
                }`}
              >
                {event.resolvedText}
              </div>
              <button
                type="button"
                onClick={() => {
                  sidAudio.keyClick();
                  onClose();
                }}
                className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
              >
                WEITER
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface TurfAttackModalProps {
  attack: TurfAttackState;
  defender: Player;
  onDecision: (choice: 'fight' | 'gang' | 'surrender') => void;
}

export const TurfAttackModal: React.FC<TurfAttackModalProps> = ({
  attack,
  defender,
  onDecision,
}) => {
  const loc = LOCATIONS[attack.locationId];
  const power = getCombatPower(defender);
  const autoWinChance = Math.min(
    85,
    Math.max(20, Math.round(45 + (power - attack.enemyPower) * 1.4))
  );

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Revier-Angriff"
    >
      <div className="w-full max-w-lg bg-[#140A0C] border-2 border-[#C46C71] text-white font-term flex flex-col">
        <div className="px-4 py-3 bg-[#813338] border-b-2 border-[#C46C71]">
          <div className="text-[11px] text-[#EDF171]">BANDENKRIEG · ALARM!</div>
          <h2 className="font-c64 text-xs sm:text-sm text-white mt-1">
            REVIER WIRD ANGEGRIFFEN
          </h2>
        </div>

        <div className="p-5 flex flex-col gap-4 text-sm">
          <p className="text-[#E4E4E7] leading-relaxed">
            <strong style={{ color: attack.attackerColor }}>{attack.attackerName}</strong>{' '}
            schickt bewaffnete Schläger zu deinem Schutzgeld-Gebiet{' '}
            <strong className="text-[#EDF171]">{loc.name}</strong>!
          </p>

          <div className="bg-black border border-[#4A4A4A] p-3 text-xs flex justify-between">
            <span>Deine Kampfkraft: <strong className="text-[#A9FF9F]">{power} ATK</strong></span>
            <span>Angreifer: <strong className="text-[#C46C71]">{attack.enemyPower} ATK</strong></span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                sidAudio.gunshot(false);
                onDecision('fight');
              }}
              className="min-h-[48px] px-3.5 py-2.5 bg-[#EDF171] hover:bg-white text-black font-c64 text-[10px] border-2 border-white cursor-pointer"
            >
              1. SELBST VERTEIDIGEN (SCHIESSEREI)
            </button>
            <button
              type="button"
              onClick={() => {
                sidAudio.keyClick();
                onDecision('gang');
              }}
              className="min-h-[46px] px-3.5 py-2 bg-[#2E2C9B] hover:bg-[#706DEB] text-white font-bold text-xs border border-[#706DEB] cursor-pointer"
            >
              2. BANDE SCHICKEN ({autoWinChance}% Siegchance · kein Risiko für dich)
            </button>
            <button
              type="button"
              onClick={() => {
                sidAudio.lossJingle();
                onDecision('surrender');
              }}
              className="min-h-[44px] px-3.5 py-2 bg-black hover:bg-[#2B2B2B] text-[#C46C71] font-bold text-xs border border-[#C46C71] cursor-pointer"
            >
              3. GEBIET KAMPFLOS AUFGEBEN
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
