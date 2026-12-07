import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney } from '../game/engine';
import type { CourtState, Player } from '../game/types';

interface CourtModalProps {
  player: Player;
  court: CourtState;
  onDecision: (choice: 'bail' | 'lawyer' | 'bribe' | 'serve') => void;
  onClose: () => void;
}

export const CourtModal: React.FC<CourtModalProps> = ({
  player,
  court,
  onDecision,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gerichtsverhandlung"
    >
      <div className="w-full max-w-lg bg-[#10101C] border-2 border-[#706DEB] text-white font-term">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#706DEB]">
          <h2 className="font-c64 text-xs sm:text-sm text-[#EDF171]">
            SCHWURGERICHT CHICAGO
          </h2>
        </div>

        <div className="p-5 flex flex-col gap-4 text-sm">
          <div className="bg-black border border-[#4A4A4A] p-3">
            <div className="text-xs text-[#75CEC8]">ANKLAGE GEGEN {player.name}:</div>
            <div className="text-base font-bold text-[#C46C71] mt-1">{court.charge}</div>
            <div className="text-xs text-[#B2B2B2] mt-1">
              Drohende Haftstrafe: <strong className="text-white">{court.baseSentence} Monate</strong> ·
              Dein Bargeld: <strong className="text-[#A9FF9F]">{formatMoney(player.cash)}</strong>
            </div>
          </div>

          {!court.resolved ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={player.cash < court.bailCost}
                onClick={() => {
                  sidAudio.cash();
                  onDecision('bail');
                }}
                className={`min-h-[44px] px-3 py-2 text-xs font-bold border ${
                  player.cash >= court.bailCost
                    ? 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
                    : 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                }`}
              >
                1. Kaution zahlen ({formatMoney(court.bailCost)}) — Sofort frei
              </button>
              <button
                type="button"
                disabled={player.cash < court.lawyerCost}
                onClick={() => {
                  sidAudio.keyClick();
                  onDecision('lawyer');
                }}
                className={`min-h-[44px] px-3 py-2 text-xs font-bold border ${
                  player.cash >= court.lawyerCost
                    ? 'bg-[#2E2C9B] text-white border-[#706DEB] hover:bg-[#706DEB] cursor-pointer'
                    : 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                }`}
              >
                2. Star-Anwalt engagieren ({formatMoney(court.lawyerCost)}) —{' '}
                {court.hasConsigliere ? '85% Freispruch (Consigliere!)' : '65% Freispruch'}
              </button>
              <button
                type="button"
                disabled={player.cash < court.bribeCost}
                onClick={() => {
                  sidAudio.keyClick();
                  onDecision('bribe');
                }}
                className={`min-h-[44px] px-3 py-2 text-xs font-bold border ${
                  player.cash >= court.bribeCost
                    ? 'bg-[#8E5029] text-white border-[#EDF171] hover:bg-[#EDF171] hover:text-black cursor-pointer'
                    : 'bg-[#1a1a1a] text-[#666] border-[#444] cursor-not-allowed'
                }`}
              >
                3. Richter bestechen ({formatMoney(court.bribeCost)}) — Risiko!
              </button>
              <button
                type="button"
                onClick={() => {
                  sidAudio.jailDoor();
                  onDecision('serve');
                }}
                className="min-h-[44px] px-3 py-2 text-xs font-bold border bg-black text-[#C46C71] border-[#C46C71] hover:bg-[#813338] hover:text-white cursor-pointer"
              >
                4. Strafe absitzen ({court.baseSentence} Monate Knast)
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="bg-[#1B1B36] border border-[#EDF171] p-3 text-[#EDF171]">
                {court.resultText}
              </div>
              <button
                type="button"
                onClick={() => {
                  sidAudio.keyClick();
                  onClose();
                }}
                className="min-h-[46px] bg-[#EDF171] text-black font-c64 text-xs border-2 border-white cursor-pointer"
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
