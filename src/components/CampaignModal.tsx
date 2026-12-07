import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney } from '../game/engine';
import { CAMPAIGN_CHAPTERS } from '../game/meta';
import type { CampaignChapterDef, GameState, Player } from '../game/types';

interface CampaignModalProps {
  state: GameState;
  player: Player;
  onFightBoss: (chapter: CampaignChapterDef) => void;
  onClose: () => void;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({
  state,
  player,
  onFightBoss,
  onClose,
}) => {
  const currentNum = player.campaignChapter ?? 1;
  const allDone = currentNum > CAMPAIGN_CHAPTERS.length;
  const activeChapter = allDone
    ? null
    : CAMPAIGN_CHAPTERS.find((c) => c.chapter === currentNum) ?? CAMPAIGN_CHAPTERS[0];
  const goals = activeChapter ? activeChapter.checkGoals(player, state) : [];
  const allGoalsMet = goals.length > 0 && goals.every((g) => g.done);

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Story-Kampagne"
    >
      <div className="w-full max-w-2xl bg-[#000000] border-4 border-[#EDF171] flex flex-col max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2E2C9B] border-b-2 border-[#EDF171] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-c64 text-xs sm:text-sm text-[#EDF171]">
              STORY-KAMPAGNE · CHICAGO
            </div>
            <div className="font-term text-xs text-[#75CEC8]">
              {allDone
                ? 'Alle 5 Kapitel abgeschlossen ★'
                : `Kapitel ${currentNum} von ${CAMPAIGN_CHAPTERS.length} · ${player.name}`}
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

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-5">
          {allDone ? (
            <div className="bg-[#0D2310] border-2 border-[#A9FF9F] p-5 text-center flex flex-col gap-2">
              <div className="font-c64 text-sm text-[#EDF171]">👑 LEGENDE VON CHICAGO</div>
              <p className="font-term text-sm text-white leading-relaxed">
                Du hast alle 5 Story-Kapitel gemeistert und sämtliche Kapitel-Bosse — inklusive
                FBI-Agent Eliot Vance — ausgeschaltet. Die Stadt liegt dir zu Füßen!
              </p>
              <div className="font-term text-xs text-[#A9FF9F] mt-1">
                Besiegte Bosse: {player.campaignStats.bossesDefeated}/5
              </div>
            </div>
          ) : activeChapter ? (
            <div className="bg-[#121226] border-2 border-[#706DEB] p-4 flex flex-col gap-4">
              <div>
                <div className="font-term text-[11px] text-[#75CEC8] tracking-widest uppercase">
                  {activeChapter.era}
                </div>
                <h2 className="font-c64 text-sm sm:text-base text-[#EDF171] mt-1">
                  {activeChapter.chapter}. {activeChapter.title}
                </h2>
                <p className="font-term text-xs sm:text-sm text-[#E0E0E0] mt-2 leading-relaxed">
                  {activeChapter.briefing}
                </p>
              </div>

              {/* Meilensteine */}
              <div className="flex flex-col gap-2">
                <div className="font-c64 text-[10px] text-[#75CEC8]">KAPITEL-ZIELE</div>
                {goals.map((g, idx) => (
                  <div
                    key={idx}
                    className={`border px-3 py-2.5 flex items-center justify-between gap-2 font-term text-xs ${
                      g.done
                        ? 'bg-[#0D2310] border-[#56AC4D] text-[#A9FF9F]'
                        : 'bg-black border-[#4A4A4A] text-white'
                    }`}
                  >
                    <span>
                      {g.done ? '✓ ' : '○ '}
                      {g.label}
                    </span>
                    <span className="tabular-nums font-semibold shrink-0">{g.progress}</span>
                  </div>
                ))}
              </div>

              {/* Boss-Info & Kampf-Button */}
              <div className="bg-black border border-[#C46C71] p-3 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-term text-[10px] text-[#C46C71] uppercase">
                      Kapitel-Boss
                    </div>
                    <div className="font-c64 text-xs text-white mt-0.5">
                      {activeChapter.bossName}
                    </div>
                  </div>
                  <div className="text-right font-term text-xs text-[#B2B2B2] tabular-nums">
                    <div>
                      HP {activeChapter.bossHp} · Stärke {activeChapter.bossPower}
                    </div>
                    <div className="text-[#EDF171]">
                      Belohnung: {formatMoney(activeChapter.rewardCash)} &amp; +
                      {activeChapter.rewardPoints} Pkt.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!allGoalsMet || player.jailTurns > 0}
                  onClick={() => onFightBoss(activeChapter)}
                  className={`w-full min-h-[46px] px-4 py-2.5 font-c64 text-[11px] border-2 transition-colors ${
                    allGoalsMet && player.jailTurns === 0
                      ? 'bg-[#C46C71] hover:bg-[#EDF171] text-black border-white cursor-pointer'
                      : 'bg-[#1A1A1A] text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                  }`}
                >
                  {player.jailTurns > 0
                    ? 'IM GEFÄNGNIS NICHT MÖGLICH'
                    : allGoalsMet
                    ? `BOSS STELLEN: ${activeChapter.bossName.toUpperCase()}`
                    : 'ALLE 3 ZIELE ERFÜLLEN, UM BOSS FREIZUSCHALTEN'}
                </button>
                <div className="font-term text-[11px] text-[#7B7B7B]">
                  Vor dem Boss-Duell wählst du die Schwierigkeit (33% / 66% / 100% Belohnung).
                </div>
              </div>
            </div>
          ) : null}

          {/* Kapitel-Übersicht */}
          <div className="flex flex-col gap-2">
            <div className="font-c64 text-[10px] text-[#75CEC8] border-b border-[#2E2C9B] pb-1">
              ALLE 5 KAPITEL
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {CAMPAIGN_CHAPTERS.map((ch) => {
                const isCompleted = currentNum > ch.chapter;
                const isActive = currentNum === ch.chapter;
                return (
                  <div
                    key={ch.chapter}
                    className={`border px-3 py-2 flex items-center justify-between gap-2 font-term text-xs ${
                      isCompleted
                        ? 'bg-[#0D2310] border-[#56AC4D] text-[#A9FF9F]'
                        : isActive
                        ? 'bg-[#1A1A3A] border-[#EDF171] text-[#EDF171]'
                        : 'bg-black border-[#333333] text-[#7B7B7B]'
                    }`}
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold">
                        {isCompleted ? '✓' : isActive ? '▶' : '🔒'} {ch.chapter}. {ch.title}
                      </span>{' '}
                      <span className="text-[11px] opacity-80">({ch.bossName})</span>
                    </div>
                    <span className="text-[11px] shrink-0 tabular-nums">
                      {isCompleted ? 'BESIEGT' : isActive ? 'AKTIV' : formatMoney(ch.rewardCash)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
