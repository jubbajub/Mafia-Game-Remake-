import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import {
  BAR_JOB_CATEGORIES,
  BAR_RETURN_BONUS_MULT,
  getBarTrustTier,
  MAX_ACTIVE_BAR_JOBS,
} from '../game/barJobs';
import { LOCATIONS } from '../game/constants';
import { formatMoney } from '../game/engine';
import type { ActiveBarJob, BarJobOffer, Player } from '../game/types';

interface BarJobBoardModalProps {
  barLocationId: 'pub_angel' | 'harbor_bar';
  player: Player;
  offers: BarJobOffer[];
  onAcceptOffer: (offer: BarJobOffer) => void;
  onTurnInJob: (job: ActiveBarJob) => void;
  onAbandonJob: (jobUid: string) => void;
  onClose: () => void;
}

export const BarJobBoardModal: React.FC<BarJobBoardModalProps> = ({
  barLocationId,
  player,
  offers,
  onAcceptOffer,
  onTurnInJob,
  onAbandonJob,
  onClose,
}) => {
  const trust = player.barTrust ?? 0;
  const tier = getBarTrustTier(trust);
  const activeJobs = player.activeBarJobs ?? [];
  const readyToTurnIn = activeJobs.filter((j) => j.status === 'return_to_bar');
  const inProgress = activeJobs.filter((j) => j.status === 'active');
  const slotsFull = activeJobs.length >= MAX_ACTIVE_BAR_JOBS;
  const barName = LOCATIONS[barLocationId].name;

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bar-Auftragsbrett"
    >
      <div className="w-full max-w-3xl bg-[#000000] border-4 border-[#EDF171] flex flex-col max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2E2C9B] border-b-2 border-[#EDF171] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-c64 text-xs sm:text-sm text-[#EDF171]">
              HINTERZIMMER-AUFTRAGSBRETT
            </div>
            <div className="font-term text-xs text-[#75CEC8]">
              {barName} · Aktive Aufträge: {activeJobs.length}/{MAX_ACTIVE_BAR_JOBS}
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
          {/* Wirt-Vertrauen */}
          <div className="bg-[#121226] border border-[#706DEB] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-term text-[11px] text-[#B2B2B2] uppercase">
                Wirt-Vertrauen ({player.barJobsCompleted ?? 0} erledigt)
              </div>
              <div className="font-c64 text-xs mt-0.5" style={{ color: tier.color }}>
                ★ {tier.label} ({trust} Pkt. · {Math.round(tier.rewardMult * 100)}% Prämie)
              </div>
            </div>
            <div className="font-term text-[11px] text-[#75CEC8]">
              {tier.nextTrust !== null
                ? `Noch ${tier.nextTrust - trust} bis nächste Stufe`
                : 'Maximale Vertrauensstufe erreicht!'}
            </div>
          </div>

          {/* Abgabebereite Aufträge (+25% Bar-Bonus) */}
          {readyToTurnIn.length > 0 && (
            <section className="flex flex-col gap-2">
              <div className="font-c64 text-[11px] text-[#A9FF9F] border-b border-[#56AC4D] pb-1">
                ABGABEBEREIT (+25% BAR-TRINKGELD!)
              </div>
              {readyToTurnIn.map((job) => {
                const bonusCash = Math.round((job.rewardCash * BAR_RETURN_BONUS_MULT) / 10) * 10;
                const bonusPts = Math.round(job.rewardPoints * 1.15);
                return (
                  <div
                    key={job.uid}
                    className="bg-[#0D2310] border-2 border-[#A9FF9F] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-c64 text-xs text-[#EDF171]">{job.title}</div>
                      <div className="font-term text-xs text-white mt-0.5">
                        Auftraggeber: {job.client} · Noch {job.turnsLeft} Rd. Zeit
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTurnInJob(job)}
                      className="min-h-[44px] px-4 py-2 bg-[#A9FF9F] hover:bg-white text-black font-c64 text-[10px] border border-white shrink-0 cursor-pointer"
                    >
                      KASSIEREN: {formatMoney(bonusCash)} (+{bonusPts} Pkt.)
                    </button>
                  </div>
                );
              })}
            </section>
          )}

          {/* Monats-Angebote */}
          <section className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E2C9B] pb-1">
              <h3 className="font-c64 text-[11px] text-[#EDF171]">
                FRISCHE AUFTRÄGE DIESEN MONAT ({offers.length})
              </h3>
              <span className="font-term text-[11px] text-[#7B7B7B]">
                Schwierigkeit wählbar (33% / 66% / 100%)
              </span>
            </div>

            {offers.length === 0 ? (
              <div className="bg-[#121226] border border-[#4A4A4A] p-4 font-term text-xs text-[#B2B2B2]">
                Alle Aufträge dieses Monats wurden bereits vergeben. Nächsten Monat hängen 4 neue
                Angebote am Brett!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {offers.map((offer) => {
                  const cat = BAR_JOB_CATEGORIES[offer.category];
                  const lockedTrust = trust < offer.minTrust;
                  const missingCar = Boolean(offer.requiresCar && !player.carId);
                  const disabled = slotsFull || lockedTrust || missingCar;
                  const previewCash = Math.round((offer.rewardCash * tier.rewardMult) / 10) * 10;
                  const previewPts = Math.round(offer.rewardPoints * tier.rewardMult);
                  const routeText = offer.stages
                    .map((st) => LOCATIONS[st.locationId].shortName)
                    .join(' → ');

                  return (
                    <div
                      key={offer.uid}
                      className={`border-2 p-3 flex flex-col gap-2.5 ${
                        lockedTrust
                          ? 'bg-[#09090E] border-[#33333C] opacity-75'
                          : 'bg-[#121226] border-[#706DEB]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="font-term text-[10px] px-1.5 py-0.5 border font-bold"
                              style={{
                                color: cat.color,
                                borderColor: cat.color,
                                backgroundColor: cat.bg,
                              }}
                            >
                              {cat.label}
                            </span>
                            {offer.stages.length > 1 && (
                              <span className="font-term text-[10px] px-1.5 py-0.5 bg-[#2E2C9B] text-[#EDF171] border border-[#706DEB]">
                                KETTE ({offer.stages.length} ORTE)
                              </span>
                            )}
                            {offer.requiresCar && (
                              <span className="font-term text-[10px] px-1.5 py-0.5 bg-black text-[#75CEC8] border border-[#4A4A4A]">
                                AUTO NÖTIG
                              </span>
                            )}
                            {lockedTrust && (
                              <span className="font-term text-[10px] px-1.5 py-0.5 bg-black text-[#C46C71] border border-[#813338]">
                                🔒 AB VERTRAUEN {offer.minTrust}
                              </span>
                            )}
                          </div>
                          <div className="font-c64 text-xs text-white">{offer.title}</div>
                          <div className="font-term text-xs text-[#CCCCCC] leading-snug">
                            {offer.description}
                          </div>
                        </div>

                        <div className="text-left sm:text-right font-term text-xs tabular-nums shrink-0">
                          <div className="font-c64 text-xs text-[#EDF171]">
                            bis {formatMoney(previewCash)}
                          </div>
                          <div className="text-[#A9FF9F]">+{previewPts} Pkt.</div>
                          <div className="text-[11px] text-[#B2B2B2]">
                            Frist: {offer.turnsLimit} Rd.
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2E2C9B] pt-2">
                        <div className="font-term text-[11px] text-[#75CEC8]">
                          <strong>Route:</strong> {routeText}
                          {offer.wantedReduce ? ` · -${offer.wantedReduce}% Fahndung` : ''}
                          {offer.bonusCarRepair ? ` · +${offer.bonusCarRepair}% Auto` : ''}
                          {offer.bonusLoanGrace ? ` · +1 Rd. Kreditfrist` : ''}
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onAcceptOffer(offer)}
                          className={`min-h-[44px] px-3.5 py-2 font-c64 text-[10px] border transition-colors shrink-0 ${
                            disabled
                              ? 'bg-black text-[#7B7B7B] border-[#4A4A4A] cursor-not-allowed'
                              : 'bg-[#EDF171] hover:bg-white text-black border-white cursor-pointer'
                          }`}
                        >
                          {lockedTrust
                            ? `VERTRAUEN ${offer.minTrust} NÖTIG`
                            : missingCar
                            ? 'AUTO ERFORDERLICH'
                            : slotsFull
                            ? `MAX. ${MAX_ACTIVE_BAR_JOBS} AKTIV`
                            : 'ANNEHMEN'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Laufende Aufträge */}
          {inProgress.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-c64 text-[10px] text-[#75CEC8] border-b border-[#2E2C9B] pb-1">
                LAUFENDE AUFTRÄGE ({inProgress.length})
              </h3>
              {inProgress.map((job) => {
                const curStage = job.stages[job.stageIndex];
                const diffLabel =
                  job.difficulty === 'easy'
                    ? '33%'
                    : job.difficulty === 'medium'
                    ? '66%'
                    : '100%';
                return (
                  <div
                    key={job.uid}
                    className="bg-black border border-[#4A4A4A] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-term text-xs"
                  >
                    <div>
                      <div className="text-white font-semibold">
                        {job.title}{' '}
                        <span className="text-[10px] text-[#EDF171]">({diffLabel})</span>
                      </div>
                      <div className="text-[#75CEC8] text-[11px]">
                        Nächstes Ziel: {curStage ? curStage.summaryText : 'Abgabe'} ·{' '}
                        <span className="text-[#B2B2B2]">
                          noch {job.turnsLeft} Rd. · {formatMoney(job.rewardCash)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAbandonJob(job.uid)}
                      className="min-h-[40px] px-3 py-1 bg-[#291012] hover:bg-[#813338] text-[#C46C71] hover:text-white border border-[#813338] text-[11px] shrink-0 cursor-pointer"
                    >
                      Abbrechen
                    </button>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
