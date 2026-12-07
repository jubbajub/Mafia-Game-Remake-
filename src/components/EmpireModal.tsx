import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import { LOCATIONS } from '../game/constants';
import { formatMoney } from '../game/engine';
import {
  BUSINESS_LEVELS,
  getActiveSupplyChains,
  getBusinessUpgradeCost,
  getCamouflageCost,
  SUPPLY_CHAINS,
} from '../game/meta';
import type { GameState, LocationId, Player } from '../game/types';

interface EmpireModalProps {
  state: GameState;
  player: Player;
  onUpgradeBusiness: (locId: LocationId) => void;
  onToggleCamouflage: (locId: LocationId) => void;
  onRetireEndless: () => void;
  onClose: () => void;
}

export const EmpireModal: React.FC<EmpireModalProps> = ({
  state,
  player,
  onUpgradeBusiness,
  onToggleCamouflage,
  onRetireEndless,
  onClose,
}) => {
  const entries = Object.entries(state.territories).filter(
    (e): e is [LocationId, NonNullable<GameState['territories'][LocationId]>] =>
      Boolean(e[1] && e[1].ownerId === player.id)
  );
  const ownedEntries = entries.filter(([, t]) => t.type === 'owned');
  const protectionEntries = entries.filter(([, t]) => t.type === 'protection');
  const activeChains = getActiveSupplyChains(state.territories, player.id);
  const activeChainIds = new Set(activeChains.map((c) => c.id));

  const totalMonthlyOwned = ownedEntries.reduce((sum, [, t]) => {
    const lvl = (t.level ?? 1) as 1 | 2 | 3 | 4;
    return sum + Math.round(t.income * BUSINESS_LEVELS[lvl].incomeMult);
  }, 0);
  const totalMonthlyRespect = ownedEntries.reduce((sum, [, t]) => {
    const lvl = (t.level ?? 1) as 1 | 2 | 3 | 4;
    return sum + BUSINESS_LEVELS[lvl].respectPerMonth;
  }, 0);
  const totalMonthlyProtection = protectionEntries.reduce((sum, [, t]) => sum + t.income, 0);
  const totalMonthlyChains = activeChains.reduce((sum, c) => sum + c.monthlyBonusCash, 0);

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Syndikat-Imperium"
    >
      <div className="w-full max-w-3xl bg-[#000000] border-4 border-[#706DEB] flex flex-col max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2E2C9B] border-b-2 border-[#706DEB] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-c64 text-xs sm:text-sm text-[#EDF171]">
              IMPERIUM &amp; LIEFERKETTEN
            </div>
            <div className="font-term text-xs text-[#75CEC8]">
              {player.name} · Bargeld: {formatMoney(player.cash)}
              {state.endlessMode ? ' · ENDLOS-MODUS' : ''}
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

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto flex flex-col gap-5">
          {/* Monats-Überblick */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
              <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Betriebe</div>
              <div className="font-c64 text-xs text-[#EDF171] mt-1 tabular-nums">
                {formatMoney(totalMonthlyOwned)}
              </div>
            </div>
            <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
              <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Schutzgeld</div>
              <div className="font-c64 text-xs text-[#75CEC8] mt-1 tabular-nums">
                {formatMoney(totalMonthlyProtection)}
              </div>
            </div>
            <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
              <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Ketten-Bonus</div>
              <div className="font-c64 text-xs text-[#A9FF9F] mt-1 tabular-nums">
                +{formatMoney(totalMonthlyChains)}
              </div>
            </div>
            <div className="bg-[#121226] border border-[#2E2C9B] p-2.5">
              <div className="text-[10px] font-term text-[#B2B2B2] uppercase">Ruf / Monat</div>
              <div className="font-c64 text-xs text-white mt-1 tabular-nums">
                +{totalMonthlyRespect} Pkt.
              </div>
            </div>
          </div>

          {/* Lieferketten-Synergien */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-[#2E2C9B] pb-1.5">
              <h3 className="font-c64 text-[11px] text-[#A9FF9F]">
                LIEFERKETTEN-SYNERGIEN ({activeChains.length}/{SUPPLY_CHAINS.length})
              </h3>
              <span className="font-term text-[11px] text-[#7B7B7B]">
                Schutzgeld oder Eigentum zählt
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {SUPPLY_CHAINS.map((chain) => {
                const isActive = activeChainIds.has(chain.id);
                return (
                  <div
                    key={chain.id}
                    className={`border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-[#0D2310] border-[#56AC4D]'
                        : 'bg-[#121226] border-[#4A4A4A]'
                    }`}
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-c64 text-[10px] ${
                            isActive ? 'text-[#A9FF9F]' : 'text-[#B2B2B2]'
                          }`}
                        >
                          {chain.name}
                        </span>
                        <span
                          className={`font-term text-[10px] px-1.5 py-0.5 border font-bold ${
                            isActive
                              ? 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                              : 'bg-black text-[#7B7B7B] border-[#4A4A4A]'
                          }`}
                        >
                          {isActive ? 'AKTIV' : 'INAKTIV'}
                        </span>
                      </div>
                      <div className="font-term text-xs text-white">{chain.effectText}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {chain.locations.map((locId) => {
                        const t = state.territories[locId];
                        const has = Boolean(t && t.ownerId === player.id);
                        return (
                          <span
                            key={locId}
                            className={`font-term text-[11px] px-2 py-1 border ${
                              has
                                ? 'bg-[#1A3B1E] border-[#A9FF9F] text-[#A9FF9F]'
                                : 'bg-black border-[#4A4A4A] text-[#7B7B7B]'
                            }`}
                          >
                            {has ? '✓ ' : ''}
                            {LOCATIONS[locId].shortName}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Eigene Betriebe (Ausbaubar 1..4 + Tarn-Fassade) */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-[#2E2C9B] pb-1.5">
              <h3 className="font-c64 text-[11px] text-[#EDF171]">
                EIGENE BETRIEBE ({ownedEntries.length})
              </h3>
              <span className="font-term text-[11px] text-[#7B7B7B]">
                Stufe 1–4 + Tarn-Fassade (-3% Fahndung/Mon.)
              </span>
            </div>

            {ownedEntries.length === 0 ? (
              <div className="bg-[#121226] border border-[#4A4A4A] p-4 font-term text-xs text-[#B2B2B2]">
                Noch keine eigenen Immobilien gekauft. Besuche einen kaufbaren Ort auf der Karte
                (z. B. Blauer Engel, Hotel Palace, Casino, Läden, Juwelier, Union Station), um
                einen Betrieb zu übernehmen und hier auszubauen.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {ownedEntries.map(([locId, terr]) => {
                  const loc = LOCATIONS[locId];
                  const lvl = (terr.level ?? 1) as 1 | 2 | 3 | 4;
                  const curInfo = BUSINESS_LEVELS[lvl];
                  const nextLvl = lvl < 4 ? ((lvl + 1) as 2 | 3 | 4) : null;
                  const nextInfo = nextLvl ? BUSINESS_LEVELS[nextLvl] : null;
                  const basePrice = loc.buyPrice ?? 2500;
                  const upgradeCost = nextLvl ? getBusinessUpgradeCost(basePrice, lvl) : 0;
                  const camoCost = getCamouflageCost(basePrice);
                  const curIncome = Math.round(terr.income * curInfo.incomeMult);
                  const nextIncome = nextInfo
                    ? Math.round(terr.income * nextInfo.incomeMult)
                    : curIncome;
                  const canUpgrade = Boolean(nextLvl && player.cash >= upgradeCost);
                  const canCamo = !terr.camouflaged && player.cash >= camoCost;

                  return (
                    <div
                      key={locId}
                      className="bg-[#121226] border-2 border-[#706DEB] p-3 flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-c64 text-xs text-white">{loc.name}</span>
                            <span className="font-term text-[11px] px-1.5 py-0.5 bg-[#2E2C9B] text-[#EDF171] border border-[#706DEB]">
                              STUFE {lvl}/4 · {curInfo.name}
                            </span>
                            {terr.camouflaged && (
                              <span className="font-term text-[11px] px-1.5 py-0.5 bg-[#0D2310] text-[#A9FF9F] border border-[#56AC4D]">
                                GETARNT
                              </span>
                            )}
                          </div>
                          <div className="font-term text-xs text-[#B2B2B2] mt-1 tabular-nums">
                            Einnahmen:{' '}
                            <strong className="text-[#EDF171]">
                              {formatMoney(curIncome)}/Monat
                            </strong>
                            {curInfo.respectPerMonth > 0 && (
                              <span className="text-[#75CEC8]">
                                {' '}
                                · +{curInfo.respectPerMonth} Ruf/Mon.
                              </span>
                            )}
                            {nextInfo && (
                              <span className="text-[#A9FF9F]">
                                {' '}
                                → Stufe {nextLvl}: {formatMoney(nextIncome)}/Mon. (+
                                {nextInfo.respectPerMonth} Ruf)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {nextLvl && nextInfo ? (
                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => onUpgradeBusiness(locId)}
                            className={`min-h-[44px] px-3 py-2 font-term text-xs font-semibold border transition-colors ${
                              canUpgrade
                                ? 'bg-[#EDF171] text-black border-white hover:bg-white cursor-pointer'
                                : 'bg-black text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                            }`}
                          >
                            AUSBAUEN → {nextInfo.name.toUpperCase()} ({formatMoney(upgradeCost)})
                          </button>
                        ) : (
                          <div className="min-h-[44px] px-3 py-2 font-c64 text-[10px] border border-[#56AC4D] bg-[#0D2310] text-[#A9FF9F] flex items-center justify-center">
                            ★ MONOPOL MAXIMAL
                          </div>
                        )}

                        {terr.camouflaged ? (
                          <div className="min-h-[44px] px-3 py-2 font-term text-xs border border-[#75CEC8] bg-[#0C1E24] text-[#75CEC8] flex items-center justify-center">
                            ✓ Tarn-Fassade aktiv (-3% Fahndung / -FBI)
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canCamo}
                            onClick={() => onToggleCamouflage(locId)}
                            className={`min-h-[44px] px-3 py-2 font-term text-xs font-semibold border transition-colors ${
                              canCamo
                                ? 'bg-[#2E2C9B] text-white border-[#75CEC8] hover:bg-[#706DEB] cursor-pointer'
                                : 'bg-black text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                            }`}
                          >
                            TARN-FASSADE ({formatMoney(camoCost)})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Schutzgeld-Reviere */}
          {protectionEntries.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-c64 text-[11px] text-[#75CEC8] border-b border-[#2E2C9B] pb-1.5">
                SCHUTZGELD-REVIERE ({protectionEntries.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {protectionEntries.map(([locId, terr]) => (
                  <div
                    key={locId}
                    className="bg-black border border-[#4A4A4A] px-3 py-2 flex items-center justify-between font-term text-xs"
                  >
                    <span className="text-white">{LOCATIONS[locId].name}</span>
                    <span className="text-[#75CEC8] tabular-nums">
                      {formatMoney(terr.income)}/Mon.
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Endlos-Modus Ruhestand */}
          {state.endlessMode && (
            <section className="border-t-2 border-[#C46C71] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="font-term text-xs text-[#B2B2B2]">
                <strong className="text-[#EDF171]">Endlos-Imperium aktiv:</strong> Alle 3 Runden
                drohen FBI-/Steuer-Razzien. Du kannst deine Herrschaft jederzeit geordnet beenden
                und in der Ruhmeshalle verewigen.
              </div>
              <button
                type="button"
                onClick={onRetireEndless}
                className="min-h-[44px] px-4 py-2 bg-[#813338] hover:bg-[#C46C71] text-white hover:text-black border border-[#C46C71] font-c64 text-[10px] shrink-0 cursor-pointer"
              >
                IN RUHESTAND GEHEN
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
