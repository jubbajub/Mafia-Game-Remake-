import React, { useEffect, useRef, useState } from 'react';
import { sidAudio } from '../audio/sidAudio';
import { drawTitleSkyline } from '../canvas/pixelArt';
import { DEFAULT_RIVAL_NAMES, PLAYER_COLORS } from '../game/constants';
import { isScenarioUnlocked, loadMetaProfile, SCENARIO_LIST } from '../game/meta';
import { APP_VERSION, BUILD_DATE } from '../game/version';
import type { Difficulty, GameConfig, ScenarioId } from '../game/types';

interface TitleScreenProps {
  onStart: (config: GameConfig) => void;
  onOpenLoad: () => void;
  onOpenManual: () => void;
  onOpenHallOfFame: () => void;
  hasSaves: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onOpenLoad,
  onOpenManual,
  onOpenHallOfFame,
  hasSaves,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playerCount, setPlayerCount] = useState(2);
  const [players, setPlayers] = useState<Array<{ name: string; isAI: boolean }>>([
    { name: 'Don Andrè', isAI: false },
    { name: 'Al Sefer', isAI: true },
    { name: DEFAULT_RIVAL_NAMES[1], isAI: true },
    { name: DEFAULT_RIVAL_NAMES[2], isAI: true },
  ]);
  const [endYear, setEndYear] = useState<number | null>(1935);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('classic');
  const metaProfile = loadMetaProfile();

  useEffect(() => {
    let tick = 0;
    const render = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      drawTitleSkyline(ctx, tick);
      tick += 1;
    };
    render();
    const id = window.setInterval(render, 85);
    return () => window.clearInterval(id);
  }, []);

  const handleStart = () => {
    sidAudio.unlock();
    sidAudio.fanfare();
    const safeScenarioId: ScenarioId = isScenarioUnlocked(scenarioId, metaProfile)
      ? scenarioId
      : 'classic';
    onStart({
      players: players.slice(0, playerCount),
      endYear,
      difficulty,
      scenarioId: safeScenarioId,
    });
  };

  return (
    <div className="bg-[#000000] border-4 border-[#2E2C9B] p-4 sm:p-8 flex flex-col gap-6">
      {/* Animierter C64 Titel-Banner */}
      <div className="flex flex-col items-center text-center gap-3">
        <div className="text-xs font-term text-[#75CEC8] tracking-widest">
          CHICAGO 1925 · IGELSOFT-KLASSIKER 1986 · REMAKE V1.20
        </div>
        <h1 className="font-c64 text-4xl sm:text-6xl text-[#EDF171] tracking-wider drop-shadow-[4px_4px_0_#813338]">
          MAFIA
        </h1>
        <p className="font-term text-sm sm:text-base text-[#B2B2B2] max-w-2xl">
          Frisch aus dem Gefängnis mit ein paar Dollar in der Tasche. Baue deine Bande auf,
          schmuggle Whisky, kassiere Schutzgeld und werde zum Chef der Unterwelt.
        </p>
      </div>

      {/* VIC-II Multicolor Skyline Canvas */}
      <div className="w-full max-w-4xl mx-auto border-2 border-[#706DEB] bg-black">
        <canvas
          ref={canvasRef}
          width={160}
          height={68}
          className="w-full h-auto block pixelated"
        />
      </div>

      {/* Setup-Grid (Desktop 2-Spalten, Mobile gestapelt) */}
      <div className="w-full max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Links: Spieler-Konfiguration */}
        <div className="lg:col-span-7 bg-[#121226] border-2 border-[#706DEB] p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E2C9B] pb-3">
            <span className="font-c64 text-xs text-[#EDF171]">SPIELER (1-4)</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    sidAudio.unlock();
                    sidAudio.keyClick();
                    setPlayerCount(n);
                  }}
                  className={`min-w-[44px] min-h-[40px] px-3 font-c64 text-xs border transition-colors cursor-pointer ${
                    playerCount === n
                      ? 'bg-[#EDF171] text-black border-[#EDF171]'
                      : 'bg-[#000000] text-[#B2B2B2] border-[#4A4A4A] hover:border-[#75CEC8]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {Array.from({ length: playerCount }).map((_, idx) => {
              const p = players[idx];
              const col = PLAYER_COLORS[idx];
              return (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-black border border-[#4A4A4A] p-2"
                >
                  <span
                    className="w-6 h-6 shrink-0 flex items-center justify-center font-c64 text-[10px] text-black"
                    style={{ backgroundColor: col.hex }}
                  >
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    maxLength={14}
                    value={p.name}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setPlayers((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                      );
                    }}
                    aria-label={`Name Spieler ${idx + 1}`}
                    className="flex-1 min-w-0 bg-transparent font-term text-sm text-white uppercase focus:outline-none px-1"
                  />
                  {idx === 0 ? (
                    <span className="text-xs font-term text-[#A9FF9F] px-2 shrink-0">
                      MENSCH
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sidAudio.keyClick();
                        setPlayers((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, isAI: !item.isAI } : item
                          )
                        );
                      }}
                      className={`min-h-[36px] px-2.5 text-xs font-term border cursor-pointer shrink-0 whitespace-nowrap ${
                        p.isAI
                          ? 'bg-[#2E2C9B] text-[#75CEC8] border-[#706DEB]'
                          : 'bg-[#56AC4D] text-black border-[#A9FF9F]'
                      }`}
                    >
                      {p.isAI ? 'CPU-BOSS' : 'MENSCH'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 4 Spezial-Szenarien */}
          <div className="border-t border-[#2E2C9B] pt-3 flex flex-col gap-2">
            <div className="font-c64 text-[11px] text-[#75CEC8]">SZENARIO WÄHLEN</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SCENARIO_LIST.map((sc) => {
                const unlocked = isScenarioUnlocked(sc.id, metaProfile);
                const selected = unlocked && scenarioId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked) return;
                      sidAudio.unlock();
                      sidAudio.keyClick();
                      setScenarioId(sc.id);
                    }}
                    className={`min-h-[44px] text-left p-2.5 border transition-colors flex flex-col gap-1 ${
                      !unlocked
                        ? 'bg-[#09090D] border-[#2C2C34] text-[#666666] opacity-70 cursor-not-allowed'
                        : selected
                        ? 'bg-[#1D1C08] border-[#EDF171] text-white cursor-pointer'
                        : 'bg-black border-[#4A4A4A] text-[#B2B2B2] hover:border-[#75CEC8] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`font-c64 text-[9px] sm:text-[10px] ${
                          !unlocked
                            ? 'text-[#7B7B7B]'
                            : selected
                            ? 'text-[#EDF171]'
                            : 'text-white'
                        }`}
                      >
                        {!unlocked ? '🔒 ' : ''}
                        {sc.name}
                      </span>
                      <span
                        className={`font-term text-[9px] px-1 py-0.5 border font-bold shrink-0 ${
                          !unlocked
                            ? 'bg-black text-[#7B7B7B] border-[#3A3A44]'
                            : selected
                            ? 'bg-[#EDF171] text-black border-[#EDF171]'
                            : 'bg-[#121226] text-[#75CEC8] border-[#2E2C9B]'
                        }`}
                      >
                        {unlocked ? sc.badge : 'GESPERRT'}
                      </span>
                    </div>
                    <span className="font-term text-[11px] leading-snug text-[#B2B2B2]">
                      {unlocked
                        ? sc.description
                        : 'Freischaltung: Gewinne zuerst „Klassik 1925“ oder „Aus der Gosse“.'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rechts: Regeln & Start */}
        <div className="lg:col-span-5 bg-[#121226] border-2 border-[#706DEB] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div>
              <div className="font-c64 text-[11px] text-[#75CEC8] mb-2">SPIELDAUER</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: '1935', val: 1935 },
                  { label: '1945', val: 1945 },
                  { label: 'OPEN', val: null },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      sidAudio.keyClick();
                      setEndYear(opt.val);
                    }}
                    className={`min-h-[42px] font-term text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                      endYear === opt.val
                        ? 'bg-[#75CEC8] text-black border-[#75CEC8]'
                        : 'bg-black text-[#B2B2B2] border-[#4A4A4A] hover:border-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="font-c64 text-[11px] text-[#75CEC8] mb-2">POLIZEI-HÄRTE</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'NORMAL', val: 'normal' as Difficulty },
                  { label: 'ELIOT NESS', val: 'hard' as Difficulty },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      sidAudio.keyClick();
                      setDifficulty(opt.val);
                    }}
                    className={`min-h-[42px] font-term text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                      difficulty === opt.val
                        ? 'bg-[#C46C71] text-black border-[#C46C71]'
                        : 'bg-black text-[#B2B2B2] border-[#4A4A4A] hover:border-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs font-term text-[#B2B2B2] leading-relaxed border-t border-[#2E2C9B] pt-3">
              <strong className="text-[#EDF171]">Sofortsieg:</strong> Rang „Chef d. Unterwelt“
              (8.500 Pkt.), Geldtransporter überfallen &amp; Bürgermeister ausschalten.
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleStart}
              className="w-full min-h-[48px] bg-[#EDF171] hover:bg-white text-black font-c64 text-xs sm:text-sm py-3 px-4 border-2 border-white cursor-pointer transition-colors"
            >
              SPIEL STARTEN
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sidAudio.unlock();
                  sidAudio.keyClick();
                  onOpenLoad();
                }}
                className={`min-h-[44px] font-term text-xs font-semibold border px-3 py-2 cursor-pointer whitespace-nowrap ${
                  hasSaves
                    ? 'bg-[#2E2C9B] text-white border-[#706DEB] hover:bg-[#706DEB]'
                    : 'bg-black text-[#7B7B7B] border-[#4A4A4A] hover:text-white'
                }`}
              >
                DISK LADEN
              </button>
              <button
                type="button"
                onClick={() => {
                  sidAudio.unlock();
                  sidAudio.keyClick();
                  onOpenManual();
                }}
                className="min-h-[44px] bg-black text-[#75CEC8] border border-[#75CEC8] hover:bg-[#75CEC8] hover:text-black font-term text-xs font-semibold px-3 py-2 cursor-pointer whitespace-nowrap"
              >
                ANLEITUNG
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                sidAudio.unlock();
                sidAudio.keyClick();
                onOpenHallOfFame();
              }}
              className="w-full min-h-[44px] bg-[#1A1A0E] text-[#EDF171] border border-[#EDF171] hover:bg-[#EDF171] hover:text-black font-term text-xs font-semibold px-3 py-2 cursor-pointer whitespace-nowrap"
            >
              ★ RUHMESHALLE &amp; TROPHÄEN
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#2E2C9B] pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-term text-[#7B7B7B] tabular-nums">
        <span>VERSION v{APP_VERSION}</span>
        <span>LETZTER BUILD: {BUILD_DATE}</span>
      </div>
    </div>
  );
};
