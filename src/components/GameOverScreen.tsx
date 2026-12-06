import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney, getPlayerNetWorth, getRank } from '../game/engine';
import type { GameState } from '../game/types';

interface GameOverScreenProps {
  state: GameState;
  onRestart: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({ state, onRestart }) => {
  const winner = state.players.find((p) => p.id === state.winnerId) ?? state.players[0];
  const ranked = [...state.players].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return getPlayerNetWorth(b, state) - getPlayerNetWorth(a, state);
  });

  return (
    <div className="bg-black border-4 border-[#EDF171] p-6 sm:p-10 flex flex-col items-center gap-6 text-center font-term">
      <div className="text-xs text-[#75CEC8] tracking-widest">
        CHICAGO · ENDE NACH {state.round} RUNDEN ({state.year})
      </div>
      <h1 className="font-c64 text-2xl sm:text-4xl text-[#EDF171] leading-snug">
        SPIEL BEENDET
      </h1>
      <div className="max-w-xl bg-[#121226] border-2 border-[#706DEB] p-4">
        <div className="text-xs text-[#B2B2B2]">SIEGER</div>
        <div
          className="font-c64 text-lg sm:text-2xl mt-1"
          style={{ color: winner?.color ?? '#EDF171' }}
        >
          {winner?.name}
        </div>
        <p className="text-xs sm:text-sm text-white mt-2">{state.winReason}</p>
      </div>

      <div className="w-full max-w-2xl overflow-x-auto border border-[#4A4A4A]">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#2E2C9B] text-[#EDF171]">
            <tr>
              <th className="p-2.5">#</th>
              <th className="p-2.5">Gangster</th>
              <th className="p-2.5">Rang</th>
              <th className="p-2.5 text-right">Punkte</th>
              <th className="p-2.5 text-right">Vermögen</th>
              <th className="p-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B2B2B] bg-black">
            {ranked.map((p, i) => (
              <tr key={p.id}>
                <td className="p-2.5 text-[#7B7B7B]">{i + 1}</td>
                <td className="p-2.5 font-bold" style={{ color: p.color }}>
                  {p.name}
                </td>
                <td className="p-2.5 text-[#B2B2B2]">{getRank(p.points).title}</td>
                <td className="p-2.5 text-right text-[#EDF171] font-bold">
                  {p.points.toLocaleString('de-DE')}
                </td>
                <td className="p-2.5 text-right text-[#A9FF9F]">
                  {formatMoney(getPlayerNetWorth(p, state))}
                </td>
                <td className="p-2.5 text-right text-xs">
                  {p.alive ? 'AKTIV' : 'AUSGESCH.'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={() => {
          sidAudio.keyClick();
          onRestart();
        }}
        className="min-h-[48px] px-8 bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
      >
        NEUES SPIEL
      </button>
    </div>
  );
};
