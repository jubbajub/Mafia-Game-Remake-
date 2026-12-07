import React from 'react';
import { sidAudio } from '../audio/sidAudio';
import type { SaveSlotMeta } from '../game/types';

interface DiskModalProps {
  mode: 'save_load' | 'manual';
  canSave: boolean;
  slots: Array<SaveSlotMeta | null>;
  onSave: (slot: number) => void;
  onLoad: (slot: number) => void;
  onDelete: (slot: number) => void;
  onClose: () => void;
}

export const DiskModal: React.FC<DiskModalProps> = ({
  mode,
  canSave,
  slots,
  onSave,
  onLoad,
  onDelete,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-contain bg-black/85 flex items-start sm:items-center justify-center p-2 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'manual' ? 'Spielanleitung' : '1541 Diskettenlaufwerk'}
    >
      <div className="w-full max-w-xl max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))] sm:max-h-[88dvh] flex flex-col bg-[#0E0E1A] border-2 border-[#706DEB] text-white font-term">
        <div className="px-4 py-3 bg-[#2E2C9B] border-b-2 border-[#706DEB] flex items-center justify-between">
          <span className="font-c64 text-xs text-[#EDF171]">
            {mode === 'manual' ? 'ANLEITUNG · MAFIA 1986' : 'FLOPPY 1541 · DISKETTEN'}
          </span>
          <button
            type="button"
            onClick={() => {
              sidAudio.keyClick();
              onClose();
            }}
            className="min-h-[38px] px-3 bg-black text-white border border-white text-xs font-bold cursor-pointer"
          >
            ESC ✕
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex flex-col gap-3 text-xs sm:text-sm leading-relaxed">
          {mode === 'save_load' ? (
            <>
              <p className="text-[#B2B2B2] text-xs">
                Speichere oder lade deinen Spielstand lokal im Browser (Drive 8 · 3 Slots).
              </p>
              {[1, 2, 3].map((slotNum, idx) => {
                const meta = slots[idx];
                return (
                  <div
                    key={slotNum}
                    className="bg-black border border-[#4A4A4A] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-c64 text-[11px] text-[#EDF171]">
                        DISK {slotNum}
                      </div>
                      {meta ? (
                        <div className="text-xs text-[#B2B2B2] mt-1">
                          {meta.dateLabel} (Runde {meta.round}) · {meta.playerCount} Spieler ·{' '}
                          <span className="text-white">{meta.leaderName}</span> ({meta.leaderPoints} Pkt.)
                          <div className="text-[11px] text-[#7B7B7B]">
                            Gespeichert: {meta.savedAt}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-[#7B7B7B] mt-1">LEERE DISKETTE</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canSave && (
                        <button
                          type="button"
                          onClick={() => {
                            sidAudio.cash();
                            onSave(slotNum);
                          }}
                          className="min-h-[40px] px-3 bg-[#EDF171] text-black font-bold text-xs border border-white cursor-pointer"
                        >
                          SAVE
                        </button>
                      )}
                      {meta && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              sidAudio.bootBeep();
                              onLoad(slotNum);
                            }}
                            className="min-h-[40px] px-3 bg-[#2E2C9B] text-white font-bold text-xs border border-[#706DEB] cursor-pointer"
                          >
                            LOAD
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sidAudio.error();
                              onDelete(slotNum);
                            }}
                            className="min-h-[40px] px-2.5 bg-black text-[#C46C71] font-bold text-xs border border-[#C46C71] cursor-pointer"
                          >
                            DEL
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="flex flex-col gap-3 text-[#B2B2B2]">
              <div>
                <h3 className="text-[#EDF171] font-bold mb-1">1. Spielziel</h3>
                <p>
                  Du startest im Januar 1925 als kleiner Anfänger in Chicago. Gewinne entweder
                  durch die höchste Punktzahl am Spielende oder durch den{' '}
                  <strong className="text-white">klassischen Sofortsieg</strong>:
                  Rang „Chef d. Unterwelt“ (8.500 Pkt.) + Geldtransporter ausrauben + Bürgermeister
                  im Rathaus ausschalten.
                </p>
              </div>
              <div>
                <h3 className="text-[#EDF171] font-bold mb-1">2. Steuerung</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong className="text-white">Maus / Touch:</strong> Klicke auf ein gelb umrandetes Feld oder Gebäude zum Ziehen &amp; Betreten.</li>
                  <li><strong className="text-white">Tastatur:</strong> Pfeiltasten oder WASD zum Bewegen, <kbd className="text-white">ENTER</kbd> öffnet Gebäude / beendet Runde, <kbd className="text-white">ESC</kbd> schließt Menüs.</li>
                  <li><strong className="text-white">Schießerei:</strong> Triff den gelben Bereich im Ziel-Balken für 1,5x Volltreffer!</li>
                </ul>
              </div>
              <div>
                <h3 className="text-[#EDF171] font-bold mb-1">3. Bewährte C64-Strategien</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Starte mit <strong className="text-white">Taschendiebstahl</strong> (Bahnhof / U-Bahn), um auf Rang „Kleinganove“ zu kommen.</li>
                  <li>Kaufe früh ein <strong className="text-white">Auto</strong> (mehr Felder &amp; Whisky-Fässer) und handle Alkohol vom Hafen/Bahnhof in die Kneipe oder ins Casino.</li>
                  <li>Lege überschüssiges Bargeld bei <strong className="text-white">Kredit-Hai Tony</strong> an (+8% Zinsen pro Monat!).</li>
                  <li>Achtung bei eigenen Krediten: Wer nach <strong className="text-white">6 Runden</strong> nicht tilgt, verliert seinen gesamten Besitz!</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
