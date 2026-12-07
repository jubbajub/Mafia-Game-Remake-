import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { formatMoney } from '../game/engine';
import type { TurnSummaryData } from '../game/types';

interface TurnSummaryOverlayProps {
  summary: TurnSummaryData;
  onContinue: () => void;
}

export const TurnSummaryOverlay: React.FC<TurnSummaryOverlayProps> = ({
  summary,
  onContinue,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Monatsabrechnung"
    >
      <div className="w-full max-w-lg bg-[#0E0E1A] border-2 border-[#EDF171] text-white font-term">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#EDF171] flex items-center justify-between">
          <span className="font-c64 text-xs text-[#EDF171]">MONATSABRECHNUNG</span>
          <span className="text-xs text-[#75CEC8]">{summary.monthLabel}</span>
        </div>

        <div className="p-5 flex flex-col gap-4 text-sm">
          {/* Chicago Tribune mit echtem Welteffekt */}
          <div className="bg-[#E5E0C9] text-black p-3 border-2 border-[#4A4A4A]">
            <div className="text-[10px] font-bold tracking-widest border-b border-black pb-0.5 text-center">
              THE CHICAGO TRIBUNE · EXTRA
            </div>
            <div className="font-c64 text-[11px] mt-2 leading-5 text-center">
              {summary.headline.title}
            </div>
            <div className="text-xs mt-1 text-center">{summary.headline.body}</div>
            <div className="mt-2 pt-1 border-t border-black/30 text-[11px] font-bold text-center text-[#813338]">
              WELTEFFEKT: {summary.headline.effectBadge} · LAGE: {summary.escalationLabel}
            </div>
          </div>

          <div className="text-xs text-[#B2B2B2]">
            Bilanz für <strong style={{ color: summary.playerColor }}>{summary.playerName}</strong>
          </div>

          <div className="bg-black border border-[#4A4A4A] p-3 flex flex-col gap-1.5 text-xs">
            <Row label="Schutzgeld-Einnahmen" value={summary.incomeProtection} positive />
            <Row label="Immobilien-Gewinne" value={summary.incomeProperty} positive />
            {(summary.incomeSupplyChains ?? 0) > 0 && (
              <Row label="Lieferketten-Synergien" value={summary.incomeSupplyChains ?? 0} positive />
            )}
            {(summary.autoLaunderedClean ?? 0) > 0 && (
              <Row label="Auto-Geldwäsche (85%)" value={summary.autoLaunderedClean ?? 0} positive />
            )}
            {summary.accountantBonus > 0 && (
              <Row label="Buchhalter-Bonus (+15%)" value={summary.accountantBonus} positive />
            )}
            <Row label="Kredit-Anlage Zinsen (8%)" value={summary.incomeInvestment} positive />
            <Row label="Bank-Zinsen (2,5%)" value={summary.incomeBankInterest} positive />
            <Row label="Banden-Gagen" value={-summary.expenseWages} />
            {summary.expenseSpecialists > 0 && (
              <Row label="Spezialisten-Gagen" value={-summary.expenseSpecialists} />
            )}
            {summary.expenseLoanInterest > 0 && (
              <Row label="Kredit-Hai Zinsen (auf Schuld)" value={-summary.expenseLoanInterest} />
            )}
            {(summary.fbiEndlessFine ?? 0) > 0 && (
              <Row label="FBI-/Steuer-Razzia (Endlos)" value={-(summary.fbiEndlessFine ?? 0)} />
            )}
            <div className="border-t border-[#4A4A4A] pt-1.5 mt-1 flex justify-between font-bold text-sm">
              <span>Netto-Veränderung</span>
              <span className={summary.netChange >= 0 ? 'text-[#A9FF9F]' : 'text-[#C46C71]'}>
                {summary.netChange >= 0 ? '+' : ''}
                {formatMoney(summary.netChange)}
              </span>
            </div>
          </div>

          {summary.rankUp && (
            <div className="bg-[#193A18] border border-[#A9FF9F] p-2.5 text-xs text-[#A9FF9F] text-center font-bold">
              RANG-AUFSTIEG! Du bist jetzt: {summary.rankUp.toUpperCase()}!
            </div>
          )}

          {summary.foreclosed && (
            <div className="bg-[#3D171A] border border-[#C46C71] p-2.5 text-xs text-[#C46C71] font-bold">
              PFÄNDUNG! Tony hat deine Schulden nach 6 Runden eingetrieben — alle Besitztümer verloren!
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onContinue();
            }}
            className="min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs border-2 border-white cursor-pointer"
          >
            WEITER (ENTER)
          </button>
        </div>
      </div>
    </div>
  );
};

const Row: React.FC<{ label: string; value: number; positive?: boolean }> = ({
  label,
  value,
  positive,
}) => (
  <div className="flex justify-between">
    <span className="text-[#B2B2B2]">{label}</span>
    <span
      className={
        value === 0
          ? 'text-[#7B7B7B]'
          : positive || value > 0
          ? 'text-[#A9FF9F]'
          : 'text-[#C46C71]'
      }
    >
      {value > 0 ? `+${formatMoney(value)}` : formatMoney(value)}
    </span>
  </div>
);
