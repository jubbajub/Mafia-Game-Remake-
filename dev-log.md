# Projekt-Protokoll & Implementierungen

## [2026-12-06] Initial-Build: MAFIA 1986 (C64 Remake)
- **Anfrage:** 1:1 Browser-Remake des deutschen C64-Kultspiels *Mafia* (1986, Igelsoft) inklusive originaler Grafik-Assets und nostalgischer 8-Bit-Soundeffekte.
- **Technischer Hinweis (Audit):** Urheberrechtlich geschützte Original-ROM-/Binary-Assets (`.d64`/`.prg` Sprites) können nicht direkt extrahiert werden. Alle Grafiken wurden stattdessen prozedural in der exakten **VIC-II 16-Farben-Palette (Colodore/Pepto)** via HTML5 `<canvas>` (`imageSmoothingEnabled = false`) detailgetreu nachgebildet; der Sound nutzt einen 3-stimmigen **MOS 6581 SID-inspirierten Web-Audio-Synthesizer**.
- **Umsetzung:**
  - **Architektur:** React 19, TypeScript, Vite, Tailwind CSS v4 (reiner Client-Build, Persistenz über `localStorage` als 3 × 1541-Diskettenslots).
  - **Core-Engine (`src/game/engine.ts`, `constants.ts`, `types.ts`):**
    - 12×9 Chicago-Stadtkarte (1925) mit 16 authentischen Orten (Bank, Kredit-Hai Tony, Waffen-Joe, Mike's Autohaus, Blauer Engel, Hafen-Destille, Union Station, U-Bahn, Blüten-Ede, Grand Casino, Hotel Palace, Maxwell St. Läden, Juwelier Tiffany, Polizeipräsidium, St. Mercy Hospital, Rathaus).
    - BFS-Wegfindung, Fahrzeug-Reichweiten & Laderaum-System (Whisky-Schmuggel).
    - Original-Regelwerk inkl. **6-Runden-Pfändungsfrist** beim Kredit-Hai, passivem Zins-Investment (+8%/Monat), Schutzgeld & Immobilienkauf.
    - Dynamische Events: Patrouillierende Polizeistreife & zufälliger **Geldtransporter**.
    - Sofortsieg-Bedingung (Rang „Chef d. Unterwelt“ 8.500 Pkt. + Geldtransporter + Bürgermeister-Attentat) oder Zeitlimit (1935 / 1945 / Open-End).
    - 1–4 Spieler Hotseat + automatische KI-Rivalen (Al Capone, Bugsy Moran, Lucky Luciano, Dutch Schultz).
  - **Grafik & UX (`src/canvas/*`, `src/components/*`):**
    - Überspringbare Commodore 64 BASIC V2 Boot-Sequenz (`LOAD "MAFIA 1986",8,1`).
    - Animierte VIC-II Szenen für Titelbildschirm, alle 16 Orte und Schießereien.
    - Interaktive Minispiele: **Schießerei** mit Timing-Fadenkreuz, **8-Bit Roulette**, **Einarmiger Bandit**, **Schwurgericht/Knastausbruch**.
    - Optionaler CRT-Scanline-Filter, Tastatursteuerung (Pfeiltasten/WASD, Enter, Space, Esc) sowie Mobile Touch-Targets (>= 44px) inkl. D-Pad.
  - **Audio (`src/audio/sidAudio.ts`):** 13 synthetisierte 8-Bit SFX (Revolver, Tommy-Gun-Salve, Dynamit, Sirene, Kasse, Knasttür, Roulette, Fanfare u. a.) + zuschaltbare 3-stimmige 1920er-Noir-Chiptune.

## [2026-12-06] Fix: Vercel Build-Fehler (`ERESOLVE esbuild` vs. `vite@8.4.1`)
- **Anfrage:** Behebung von `npm error code ERESOLVE` beim Vercel-Deployment.
- **Ursache:** Root-`devDependency` `esbuild@^0.25.0` kollidierte mit `peerOptional esbuild@"^0.27.0 || ^0.28.0"` von `vite@8.4.1`.
- **Umsetzung:** Unbenutztes `esbuild@^0.25.0` aus `package.json` entfernt (Vite 8 bringt eigenen Bundler mit und `esbuild` ist optional).

## [2026-12-06] Widmung auf dem C64-Ladebildschirm
- **Anfrage:** Persönlichen Hinweis („Von Sefer für seinen besten Freund André. Als nächstes baue ich ein Fußball- Manager 😀.“) während des Ladens auf dem C64-Bildschirm anzeigen.
- **Umsetzung:** Widmung im C64-Stil (`#EDF171` auf `#23217C`) in `C64BootScreen` ergänzt und Anzeigedauer auf 4,8 Sekunden erhöht (weiterhin per Klick/Taste überspringbar).


