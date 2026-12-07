import React, { useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney } from '../game/engine';
import { loadMetaProfile, TROPHIES } from '../game/meta';

interface HallOfFameModalProps {
  onClose: () => void;
}

export const HallOfFameModal: React.FC<HallOfFameModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'hof' | 'trophies'>('hof');
  const profile = loadMetaProfile();
  const unlockedCount = Object.keys(profile.unlockedTrophies).length;

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ruhmeshalle und Trophäen"
    >
      <div className="w-full max-w-3xl bg-[#000000] border-4 border-[#75CEC8] flex flex-col max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2E2C9B] border-b-2 border-[#75CEC8] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-c64 text-xs sm:text-sm text-[#EDF171]">
              RUHMESHALLE &amp; TROPHÄEN
            </div>
            <div className="font-term text-xs text-[#75CEC8]">
              Lokal im Browser gespeichert · {unlockedCount}/{TROPHIES.length} Trophäen
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] px-3 bg-black border border-[#75CEC8] text-[#75CEC8] hover:bg-[#75CEC8] hover:text-black font-c64 text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-[#2E2C9B] bg-[#0B0B1A] shrink-0">
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              setTab('hof');
            }}
            className={`min-h-[44px] font-c64 text-[10px] sm:text-xs border-r border-[#2E2C9B] cursor-pointer ${
              tab === 'hof'
                ? 'bg-[#EDF171] text-black'
                : 'text-[#B2B2B2] hover:text-white'
            }`}
          >
            HALL OF FAME ({profile.hallOfFame.length}/10)
          </button>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              setTab('trophies');
            }}
            className={`min-h-[44px] font-c64 text-[10px] sm:text-xs cursor-pointer ${
              tab === 'trophies'
                ? 'bg-[#75CEC8] text-black'
                : 'text-[#B2B2B2] hover:text-white'
            }`}
          >
            TROPHÄEN ({unlockedCount}/{TROPHIES.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          {tab === 'hof' ? (
            <>
              {/* Lifetime-Statistik */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
                  <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Partien</div>
                  <div className="font-c64 text-xs text-white mt-1 tabular-nums">
                    {profile.lifetimeStats.gamesFinished}
                  </div>
                </div>
                <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
                  <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Siege</div>
                  <div className="font-c64 text-xs text-[#A9FF9F] mt-1 tabular-nums">
                    {profile.lifetimeStats.victories}
                  </div>
                </div>
                <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
                  <div className="text-[10px] font-term text-[#B2B2B2] uppercase">
                    Rekord-Vermögen
                  </div>
                  <div className="font-c64 text-xs text-[#EDF171] mt-1 tabular-nums">
                    {formatMoney(profile.lifetimeStats.bestCash)}
                  </div>
                </div>
              </div>

              {profile.hallOfFame.length === 0 ? (
                <div className="bg-[#121226] border border-[#4A4A4A] p-6 text-center font-term text-xs sm:text-sm text-[#B2B2B2]">
                  Noch keine Einträge in der Ruhmeshalle. Beende eine Partie (Sieg, Ruhestand im
                  Endlos-Imperium oder Spielende), um dich hier zu verewigen.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {profile.hallOfFame.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        idx === 0
                          ? 'bg-[#1D1C08] border-[#EDF171]'
                          : 'bg-[#121226] border-[#4A4A4A]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-7 h-7 shrink-0 flex items-center justify-center font-c64 text-[10px] ${
                            idx === 0
                              ? 'bg-[#EDF171] text-black'
                              : idx === 1
                              ? 'bg-[#B2B2B2] text-black'
                              : idx === 2
                              ? 'bg-[#8B5A2B] text-white'
                              : 'bg-black text-[#7B7B7B] border border-[#4A4A4A]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-c64 text-xs text-white">{entry.playerName}</span>
                            <span
                              className={`font-term text-[10px] px-1.5 py-0.5 border font-bold ${
                                entry.victory
                                  ? 'bg-[#0D2310] text-[#A9FF9F] border-[#56AC4D]'
                                  : 'bg-[#291012] text-[#C46C71] border-[#813338]'
                              }`}
                            >
                              {entry.victory ? 'SIEG' : 'ENDE'}
                            </span>
                            {entry.endless && (
                              <span className="font-term text-[10px] px-1.5 py-0.5 bg-[#2E2C9B] text-[#75CEC8] border border-[#706DEB]">
                                ENDLOS
                              </span>
                            )}
                          </div>
                          <div className="font-term text-[11px] text-[#B2B2B2] mt-0.5">
                            {entry.rankTitle} · {entry.scenarioName} · Jahr {entry.year} (
                            {entry.rounds} Rd.) · {entry.savedAt}
                          </div>
                        </div>
                      </div>
                      <div className="text-left sm:text-right font-term text-xs tabular-nums shrink-0 pl-10 sm:pl-0">
                        <div className="font-c64 text-xs text-[#EDF171]">
                          {entry.points.toLocaleString('de-DE')} PKT.
                        </div>
                        <div className="text-[#75CEC8]">{formatMoney(entry.netWorth)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TROPHIES.map((t) => {
                const unlockedDate = profile.unlockedTrophies[t.id];
                const isUnlocked = Boolean(unlockedDate);
                return (
                  <div
                    key={t.id}
                    className={`border p-3 flex items-start gap-3 ${
                      isUnlocked
                        ? 'bg-[#0D2310] border-[#56AC4D]'
                        : 'bg-[#101018] border-[#333333] opacity-75'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 shrink-0 flex items-center justify-center text-xl border ${
                        isUnlocked
                          ? 'bg-black border-[#A9FF9F]'
                          : 'bg-black border-[#4A4A4A] grayscale'
                      }`}
                    >
                      {t.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-c64 text-[10px] ${
                            isUnlocked ? 'text-[#EDF171]' : 'text-[#8C8C8C]'
                          }`}
                        >
                          {t.name}
                        </span>
                        {isUnlocked && (
                          <span className="font-term text-[10px] text-[#A9FF9F] shrink-0">
                            {unlockedDate}
                          </span>
                        )}
                      </div>
                      <div className="font-term text-xs text-[#B2B2B2] mt-1 leading-snug">
                        {t.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
