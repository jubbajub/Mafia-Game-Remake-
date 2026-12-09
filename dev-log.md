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

## [2026-12-06] Große Gameplay-Erweiterung („Chicago Underground“)
- **Anfrage:** Spiel spannender und abwechslungsreicher machen (alle 5 Schwerpunkte bestätigt: Ereignisse/Missionen, aktive Bandenkriege, neue 8-Bit Minispiele mit Überfall-Planung, tieferer Schwarzmarkt, Spezialisten/Upgrades; ausgewogene Eskalation).
- **Umsetzung:**
  - **Interaktive Ereignisse & Kontrakte:** 6 spielbare Monats-Zufallsereignisse mit echten Wahloptionen, dynamische *Chicago Tribune*-Welteffekte (realer Einfluss auf Preise/Polizei/Casino) und ein `JOBS`-Tab mit 2 laufenden Aufträgen inkl. Fortschrittsbalken & Bonus-Frist.
  - **Aktive Bandenkriege & Diplomatie:** Beziehungsstatus (`Neutral`, `Gespannt`, `Blutfehde`, `Friede`), Waffenstillstand ($450), Sabotage ($500), direktes Bandenduell sowie aktive KI-Revierangriffe mit Verteidigungs-Entscheidung.
  - **Überfall-Planer & 8-Bit Minispiele:** Taktikwahl (`Leise`, `Bestechung`, `Brachial`) vor Bank, Juwelier, Postzug, Geldtransporter & Autodiebstahl; neue Minispiele **Tresorknacker** (VIC-II Zahlenschloss), **Chicago Chase** (3-spurige Verfolgungsjagd), **Kurzschließen** (Kabel-Sequenz) sowie **17 & 4 (Black Jack)** im Casino.
  - **4-Waren-Schwarzmarkt:** Whisky, Kuban. Zigarren, Schmuggel-Seide und Morphium (Klinik-Hintertür) inkl. Preis-Trend-Anzeigen (`BOOM`, `↑`, `↓`, `TIEF`).
  - **Spezialisten & Unterschlupf-Upgrades:** 4 einzigartige Spezialisten (*Safeknacker*, *Fluchtfahrer*, *Consigliere*, *Buchhalter*) im Blauen Engel und 3 permanente Upgrades (*Geheimkeller*, *Waffenlager*, *Funkscanner*) im Hotel Palace.
  - **Eskalation & Save-Migration:** 4-stufige Eskalationskurve inkl. temporärer Polizei-Straßensperre auf der Karte; automatische Migration älterer `localStorage`-Diskettenstände.
  - **Audio:** 7 neue 8-Bit SID-SFX (Schloss-Klick, Tresor-Öffnung, Funken, Alarm, Crash, Karten-Ausgabe, Auftrags-Fanfare).

## [2026-12-06] 6 neue komplexe 8-Bit Minispiele (+ Auto-Wertung)
- **Anfrage:** Noch mehr und komplexere Minispiele (30–60 Sek., mehrere Phasen, spielbar plus optionale Schnell-Auto-Wertung).
- **Umsetzung:**
  - **Falschgeld-Druckerei (`PressModal.tsx` bei Blüten-Ede):** 3 driftende Regler (*Tinte*, *Hitze*, *Platte*), 8-Bit-Presse-Canvas, Überhitzungs-Stau, 3 Bögen mit Note A–D (bis +45% Falschgeld & `fakeCashQuality` 56–94%, direkt wirksam beim Waschen in den Maxwell St. Läden), Buchhalter-Synergie & Auto-Wertung.
  - **Schmuggel-Boot (`BoatModal.tsx` bei Hafen-Destille):** 2-Sektoren Lake-Michigan Top-Down-Stealth-Canvas mit Riffen, Küstenwache-Suchscheinwerfern, Whisky-/Zigarren-Bonuskisten, `MOTOR AUS`-Tarnmodus, Fluchtfahrer-Bonus & Auto-Wertung.
  - **Gefängnis-Ausbruch „Joliet Breakout“ (`BreakoutModal.tsx`):** 11×8 Wächter-Labyrinth in 2 Phasen (Schlüssel `K` + optionale Kasse `$` → Lüftungsschacht `V`), Sichtkegel mit Line-of-Sight, dunkle Versteck-Nischen `A`, Safeknacker-Bonus & Auto-Wertung (42%/52%).
  - **Texas Hold’em Poker (`PokerTab.tsx` im Grand Casino):** 4. Casino-Tab gegen Al Capone & Bugsy Moran, eigener 5-aus-7-Hand-Evaluator (High Card bis Straight Flush ohne externe Abhängigkeiten), Blinds, Flop/Turn/River, Consigliere-Bluff-Hinweis & Auto-Hand.
  - **Scharfschützen-Attentat (`SniperModal.tsx` im Rathaus):** Zielfernrohr-Canvas mit Herzschlag-Schwankung, Seitenwind (mph + Vorhalt), `ATEM HALTEN`, 2 Bodyguards, 2 Schüsse, Waffenlager-Bonus, Auto-Wertung & direkte Verfolgungsjagd bei Treffer.
  - **Schleich-Einbruch (`StealthHeistModal.tsx` vor Tresor):** Grundriss-Vorstufe für leise Überfälle (Bank, Juwelier, Postzug) mit Wachen, Kameras, optionalem Stromkasten `B` (schaltet Kameras aus & erleichtert `SafeCrackModal`), Bonuskasse `$`, Funkscanner-Routenanzeige & Auto-Wertung.
  - **Engine & Audio:** Rückwärtskompatible Save-Migration (`fakeCashQuality`, aktive Minispiel-Felder) in `src/game/engine.ts` sowie 6 neue SID-SFX (`pressStamp`, `sonarPing`, `chipClink`, `heartbeat`, `sniperShot`, `powerDown`) in `src/audio/sidAudio.ts`.

## [2026-12-06] Vorbelegte Spielernamen angepasst
- **Anfrage:** Vorbelegte Spielernamen auf `Don Andrè` und `Al Sefer` ändern.
- **Umsetzung:** Standardnamen im Startbildschirm (`TitleScreen.tsx`) und ersten Standard-Rivalen (`constants.ts`) auf `Don Andrè` und `Al Sefer` gesetzt.

## [2026-12-06] v1.01 — Versionierung & automatisches Build-Datum
- **Anfrage:** Bei jeder Änderung die Versionsnummer um `.01` erhöhen und das Datum des letzten Builds sichtbar anzeigen.
- **Regel (ab sofort verbindlich):** `APP_VERSION` in `src/game/version.ts` bei jeder künftigen Änderung um `+0.01` inkrementieren (`1.01` → `1.02` → `1.03` …).
- **Umsetzung:**
  - `src/game/version.ts` angelegt (`APP_VERSION = '1.01'`, `BUILD_DATE`).
  - `vite.config.ts` injiziert `__BUILD_DATE__` automatisch bei jedem Build (`de-DE`, `Europe/Berlin`, Datum & Uhrzeit).
  - Anzeige im Footer des Startbildschirms (`TitleScreen.tsx`) sowie kompakt in der Kopfzeile (`App.tsx`, inkl. Tooltip).

## [2026-12-07] v1.02 — Mobile Safe-Area & Schutz vor unterer Smartphone-Navigation
- **Anfrage:** Auf manchen Smartphones lässt sich die untere System-/Browser-Navigation nicht ausblenden und überlappt das Spielmenü. UI entsprechend anpassen.
- **Umsetzung:**
  - `viewport-fit=cover` in `index.html` ergänzt, damit `env(safe-area-inset-bottom)` zuverlässig greift.
  - Hauptlayout (`App.tsx`) von statischem `min-h-screen` (`100vh`) auf dynamisches `min-h-[100dvh]` umgestellt und `<main>` mit großzügigem mobilen Bottom-Padding (`calc(5rem + env(safe-area-inset-bottom))`) versehen.
  - Alle `fixed inset-0` Overlays & Minispiel-Modals auf `h-[100dvh]`, `overflow-y-auto overscroll-contain`, `items-start sm:items-center` und `pb-[calc(4.5rem+env(safe-area-inset-bottom))]` umgestellt; `LocationModal` & `DiskModal` auf `max-h-[calc(100dvh-5.5rem-env(safe-area-inset-bottom))]` angepasst.
  - `APP_VERSION` in `src/game/version.ts` auf `1.02` erhöht.

## [2026-12-07] v1.03 — Aktiver Kneipen-Gelegenheitsjob (max. 1× pro Zug)
- **Anfrage:** Gelegenheitsjob in der Kneipe (`Blauer Engel`) auf maximal 1× pro Zug begrenzen und mit einer aktiven Aufgabe versehen.
- **Umsetzung:**
  - Neues Minispiel-Modal `PubJobModal.tsx` mit 3 zufälligen aktiven Aufgaben (ohne Auto-Skip): **Whisky zapfen** (3 Gläser exakt bis zur Markierung), **Türsteher-Code** (Klopfzeichen merken & wiederholen, 2 Runden) und **Kassensturz** (3 Hinterzimmer-Quittungen unter 24s Zeitdruck).
  - `pubJobDoneThisTurn` & `activePubJob` in `types.ts` und rückwärtskompatibel in `engine.ts` ergänzt; wird beim Zugwechsel in `App.tsx` zurückgesetzt.
  - Button im *Blauen Engel* (`LocationModal.tsx`) startet die aktive Aufgabe und sperrt sich nach Abschluss für den laufenden Zug (`Gelegenheitsjob (1×/Zug ✓)`).
  - `APP_VERSION` in `src/game/version.ts` auf `1.03` erhöht.

## [2026-12-07] v1.04 — Globale 3-Stufen-Schwierigkeitswahl (33%/66%/100%) & fairer Shuffle-Bag
- **Anfrage:** Vor jeder gestarteten Aufgabe im gesamten Spiel 3 Schwierigkeitsstufen anbieten (**Leicht = 33%**, **Mittel = 66%**, **Schwer = 100%** Gewinn/Ertrag/Beute). Zufällige Spielauswahl ohne Wiederholung (z. B. 3 Kneipen-Spiele), sodass jedes Spiel gleich oft dran kommt.
- **Umsetzung:**
  - Zentrale Komponente `TaskDifficultyModal.tsx` inkl. `TASK_DIFFICULTY_META` & `scaleReward()` erstellt und vor alle 9 Aufgaben-Minispiele geschaltet (`PubJob`, `Press`, `Boat`, `Breakout`, `Sniper`, `StealthHeist`, `SafeCrack`, `Hotwire`, `Chase`).
  - Echte mechanische Skalierung je Stufe (Tempo, Zielzonenbreite, Zeitlimit, Kabellänge/Schilde) plus exakte Ertragsskalierung auf **33% / 66% / 100%**.
  - Generische `drawFromShuffleBag()`-Funktion in `src/game/engine.ts` inkl. persistiertem `pubJobBag` & `lastPubJobKind` (inkl. Save-Migration). Bei Abbruch vor Spielstart wird das gezogene Spiel wieder nach vorn gelegt (kein Reroll-Exploit).
  - `APP_VERSION` in `src/game/version.ts` auf `1.04` erhöht.

## [2026-12-07] v1.05 — Langzeit-Modell „Chicago Dynasty“
- **Anfrage:** Langfristiges Motivationsmodell gegen Langeweile (bestätigt: ausbaubares Imperium & Lieferketten, mehrteilige Story-Kampagne mit Bossen, Hall of Fame / Trophäen / Spezial-Szenarien lokal im Browser, Endgame-Wahl zwischen Sieg und Endlos-Imperium).
- **Umsetzung:**
  - **Meta-System (`src/game/meta.ts`):** Lokaler Browser-Speicher (`c64_mafia_1986_meta_v1`, unabhängig von den 3 Disketten-Slots) für Top-10 Hall of Fame, Lifetime-Statistiken, **14 Trophäen** mit Toast-Benachrichtigung sowie **4 Spezial-Szenarien** (*Klassik 1925*, *Aus der Gosse*, *Schmuggel-Baron*, *FBI-Großfahndung*).
  - **Imperium & 3 Lieferketten (`EmpireModal.tsx` & `engine.ts`):** Gekaufte Betriebe sind auf **Stufe 1–4** (*Hinterhof* → *Etabliert* → *Syndikat-Zentrale* → *Monopol*) ausbaubar (bis 2,6× Einnahmen + monatlicher Ruf) plus optionale **Tarn-Fassade** (-3% Fahndung/Mon. & Razzia-Schutz). 3 aktive Lieferketten-Synergien (*Prohibition-Kette* +$480 & +20% Whisky-Absatzbonus, *Geldwäsche-Kette* Auto-Wäsche bis $600 zu 85%, *Luxus-Lieferkette* +$420 & Gratis-Waren).
  - **5-Kapitel-Story-Kampagne (`CampaignModal.tsx`):** 5 Epochen (1925–1932) mit je 3 Meilensteinen und freischaltbarem **Kapitel-Boss-Duell** inkl. 3-Stufen-Schwierigkeitswahl (33% / 66% / 100% Belohnung).
  - **Hall of Fame & Trophäen (`HallOfFameModal.tsx` & `TitleScreen.tsx`):** Zugriff direkt im Startbildschirm und in der Spiel-Kopfzeile; Szenario-Auswahl im Startbildschirm.
  - **Endgame-Wahl & Endlos-Imperium:** Bei Sieg eines menschlichen Spielers erscheint die Wahl **„Sieg feiern (Hall of Fame)“** oder **„Endlos-Imperium weiterspielen“** (ohne Zeitlimit, mit FBI-/Steuer-Razzien alle 3 Runden und manuellem Ruhestand im Imperium-Modal). Rückwärtskompatible Save-Migration in `engine.ts`.
  - `APP_VERSION` in `src/game/version.ts` auf `1.05` erhöht.

## [2026-12-07] v1.06 — Szenario-Freischaltung (Schmuggel-Baron & FBI-Großfahndung)
- **Anfrage:** Die Szenarien *Schmuggel-Baron* und *FBI-Großfahndung* erst freischalten, nachdem eines der ersten beiden Szenarien (*Klassik 1925* oder *Aus der Gosse*) erfolgreich durchgespielt wurde.
- **Umsetzung:**
  - `MetaProfile` (`src/game/types.ts`) um `completedScenarios: ScenarioId[]` erweitert (rückwärtskompatible Migration aus bestehenden Hall-of-Fame-Siegen in `loadMetaProfile()`).
  - `isScenarioUnlocked()` und `markScenarioCompleted()` in `src/game/meta.ts` ergänzt; `recordHallOfFameRun()` und der Übergang ins Endlos-Imperium (`App.tsx`) markieren das gewonnene Szenario sofort als abgeschlossen.
  - `TitleScreen.tsx` sperrt `smuggler` und `fbi_hunt` visuell (`🔒` + `GESPERRT`-Badge + Freischalt-Hinweis, `disabled`) und sichert `handleStart()` gegen ungültige Auswahl ab.
  - `APP_VERSION` in `src/game/version.ts` auf `1.06` erhöht.

## [2026-12-07] v1.07 — Bar-Auftragsbrett & 12 Stadt-Aufträge
- **Anfrage:** Aufträge in der Bar abholen und an anderen Orten in der Stadt erfüllen — alle 12 vorgeschlagenen Aufträge inkl. Zusatzsystemen umsetzen.
- **Umsetzung:**
  - **12 Bar-Aufträge (`src/game/barJobs.ts`):** *Geheimes Kuvert*, *Bestechungs-Koffer*, *VIP-Chauffeur*, *Sonderlieferung Whisky*, *Klinik-Paket*, *Pfand-Kurier*, *Schulden eintreiben*, *Zeugen einschüchtern*, *Waffen-Eskorte*, *Polizei-Akte stehlen*, *Blüten-Testlauf* und *Fluchtwagen tarnen* (1- und 2-Stationen-Ketten, Taktik-Entscheidungen vor Ort, Risiko-Checks & Spezialboni wie Fahndungssenkung, Auto-Reparatur, Kreditfrist).
  - **Auftragsbrett (`BarJobBoardModal.tsx`):** Abholbar im **Blauen Engel** und in der **Hafen-Destille**; monatliche Rotation von 4 frischen Angeboten per fairem Shuffle-Bag, max. 3 gleichzeitig aktive Aufträge, **3-Stufen-Schwierigkeit (33% / 66% / 100%)** bei Annahme.
  - **Wirt-Vertrauen & Abgabe-Wahl:** 3 Vertrauensstufen (*Bronze 100%* → *Silber 120%* → *Gold 145%*). Nach Erfüllung am Zielort Wahl zwischen **Sofort-Kasse (+1 Vertrauen)** oder **Rückkehr in die Bar (+25% Trinkgeld, +2 Vertrauen)**. Verfallene Fristen kosten `-1` Vertrauen & `-40` Ruf.
  - **Karten-Marker & UI (`ChicagoMapCanvas.tsx`, `LocationModal.tsx`, `App.tsx`):** Blinkende `!`-Marker (gelb) für aktive Ziele und `✓`-Marker (grün) für abgabebereite Bars; kompakte Übersicht im `JOBS`-Tab; rückwärtskompatible Save-Migration in `engine.ts`.
  - `APP_VERSION` in `src/game/version.ts` auf `1.07` erhöht.

## [2026-12-07] v1.08 — Natives 8-Bit-Minispiel „Schachtraub“
- **Anfrage:** Eine native Mini-Version von *Schachtraub* direkt innerhalb von *MAFIA 1986* (bestätigt: vertikales Abseilen im Schacht mit Hindernissen & Beute, startbar bei Bank, Juwelier und als Bar-Auftrag, mit 3-Stufen-Schwierigkeit 33%/66%/100% + Auto-Wertung).
- **Umsetzung:**
  - **Minispiel (`src/components/ShaftHeistModal.tsx`):** 60fps VIC-II `<canvas>`-Loop durch einen 5-Etagen-Schacht in 2 Phasen (*Abstieg* → Haupt-Tresorkoffer greifen → *Flucht zur Dachluke*). 3 Hindernistypen (*Laser-Lichtschranken*, *Dampfventile*, *bewegliche Lüftungsgitter*), einsammelbare Nebenbeute (`$`, `♦`), Tastatur- (`WASD`/Pfeile/Leertaste) & Mobile-Touch-Steuerung (`>= 44px`), Safeknacker- (+1 Halt, +12% Auto-Chance) & Funkscanner-Synergie (frühere Warnung) sowie Schnell-Auto-Wertung.
  - **Einstiegspunkte (`LocationModal.tsx`, `src/game/barJobs.ts`):** Eigene **„SCHACHTRAUB“**-Buttons bei **Bank** und **Juwelier Tiffany** (mit vorgeschalteter 3-Stufen-Schwierigkeitswahl) sowie neuer **13. Bar-Auftrag *„Schachtraub-Coup“*** (inkl. Sofort-Kasse vs. +25% Bar-Bonus direkt im Abschluss-Screen).
  - **Meta & Engine (`meta.ts`, `engine.ts`, `types.ts`, `App.tsx`):** 15. Trophäe **„Schacht-Phantom“** (`shaft_phantom`, 0 Treffer ohne Auto-Wertung), Kampagnen-Fortschritt (`majorHeistsWon`), Alarm-Übergabe ins Wachen-Gefecht (Bank/Juwelier) und rückwärtskompatible Save-Migration (`activeShaftHeist: null`).
  - `APP_VERSION` in `src/game/version.ts` auf `1.08` erhöht.

## [2026-12-07] v1.09 — HP & Fahndung in oberer HUD-Leiste
- **Anfrage:** HP und Fahndung oben über der Karte in die Übersicht verschieben/anzeigen — unterhalb von Datum und Lage.
- **Umsetzung:**
  - HUD-Leiste oberhalb der Stadtkarte (`src/App.tsx`) zweizeilig erweitert: direkt unterhalb von Datum, Lage, Bar, Punkten und Zügen werden nun **HP** (`hp/maxHp`) und **Fahndung** (`%`) inkl. farbcodierter Pixel-Balken (`tabular-nums`) angezeigt.
  - `APP_VERSION` in `src/game/version.ts` auf `1.09` erhöht.

## [2026-12-07] v1.10 — Fix: HP- & Fahndungs-Balken aus oberer HUD-Leiste entfernt
- **Anfrage:** Die Balken bei HP und Fahndung oben über der Karte ragten über den Rand hinaus und sollen entfernt werden.
- **Umsetzung:**
  - Fortschrittsbalken und `min-w`-Breiten in Zeile 2 der oberen HUD-Leiste (`src/App.tsx`) entfernt; HP (`hp/maxHp`) und Fahndung (`%`) werden nun kompakt und farbcodiert als reine Textwerte angezeigt.
  - `APP_VERSION` in `src/game/version.ts` auf `1.10` erhöht.

## [2026-12-07] v1.11 — Festes 2-Zeilen-Menü unterhalb des Titels
- **Anfrage:** Das horizontal scrollbare Menü neben „MAFIA 1986 v1.10“ fest unterhalb des Titels platzieren.
- **Umsetzung:**
  - `<header>` in `src/App.tsx` auf 2 feste Zeilen umgestellt: oben Titel + Version links und *Diskette* rechts; darunter das `<nav>` mit `flex-wrap` (ohne `overflow-x-auto`) und sichtbaren Beschriftungen für alle Menüpunkte (*SFX*, *Musik*, *CRT*, *Kampagne*, *Imperium*, *Ruhm*, *Anleitung*).
  - `APP_VERSION` in `src/game/version.ts` auf `1.11` erhöht.

## [2026-12-07] v1.12 — Kompakte Kopfzeile (-50% Höhe)
- **Anfrage:** Die Höhe der beiden neuen Kopfzeilen um 50% reduzieren.
- **Umsetzung:**
  - Container-Padding/Abstände (`py-1 gap-1`), *Diskette*- und Nav-Buttons (`h-6 px-1.5 text-[11px]`, `12px`-Icons) in `src/App.tsx` halbiert (~54px Gesamthöhe statt ~106px).
  - `APP_VERSION` in `src/game/version.ts` auf `1.12` erhöht.








## [2026-12-07] v1.13 — Einzeilige 36px-Kopfzeile & Einstellungs-Popover
- **Anfrage:** Erklärung von CRT sowie Zusammenführung der beiden Kopfzeilen in eine einzige 36px-Zeile mit Settings-Zahnrad für SFX, Musik und CRT.
- **Umsetzung:**
    - Zweizeiligen `<header>` in `src/App.tsx` auf eine einzige feste `h-9` (36px) Leiste ohne horizontales Scrollen oder Umbruch konsolidiert (`h-7` Buttons statt `h-6`).
    - Responsive Beschriftung: auf Smartphones (`< 640px`) kompakte Icon-Buttons mit `aria-label`/`title` (ab 360px Breite überlauffrei), auf größeren Screens schrittweise Einblendung der Labels (*Diskette* ab `sm:`, *Kampagne/Imperium/Ruhm* ab `lg:`, *Anleitung* & Build-Datum ab `xl:`).
    - Neues Einstellungs-Popover hinter dem Zahnrad-Icon (`Settings`) mit 40px-Touch-Toggles für **SFX (8-Bit Effekte)**, **SID-Musik** und **CRT Scanlines** (*Röhrenmonitor-Linien*) inkl. AN/AUS-Status, Versions-Footer sowie Schließen per Outside-Click oder `Escape`.
    - `APP_VERSION` in `src/game/version.ts` auf `1.13` erhöht.

## [2026-12-08] v1.14 — Szenenadaptive 4-Kanal-SID-Musik- & Atmosphären-Engine
- **Anfrage:** Mehr Atmosphäre — zu jeder Spielszene passende Musik entwickeln.
- **Umsetzung:**
    - **13 szenenspezifische Kompositionen (`src/audio/sidTracks.ts`):** *Chicago 1925 Overtüre* (Titel), *Loop District Noir* (Karte ruhig), *Fahndung & Ausnahmezustand* (hohe Eskalation/Fahndung ≥ 60%/Bandenkrieg), *Speakeasy Swing* (Kneipen & Bar-Jobs), *Grand Casino Glamour* (Casino/Poker), *Hinterzimmer & Schwarzmarkt* (Unterwelt/Imperium), *Macht & Salon* (Bank/Hotel/Juwelier/Rathaus), *Schatten & Tresor* (alle Einbruchs-/Schmuggel-Minispiele), *Tommy-Gun & Fluchtjagd* (Schießerei/Chase/Boss), *Atem des Scharfschützen* (Rathaus-Attentat), *Gesetz & Schwurgericht* (Polizei/Gericht/Knast) sowie *Chef der Unterwelt* (Sieg) & *Regen über Chicago* (Niederlage).
    - **Lookahead-SID-Engine & Prozedural-Ambient (`src/audio/sidAudio.ts`):** 4-Kanal-Synthesizer (Lead mit Vibrato, Walking/Sub-Bass, C64-Arpeggio, 8-Bit-Drums) mit Swing-Timing, Warmth-Filter, Noir-Slapback-Echo, 650ms-Szenen-Crossfade, Auto-Ducking bei lauten SFX, Tab-Pausierung (`visibilitychange`) und prozeduralen Umgebungsbetten (Regen, Wind, Kneipe, Hafenwellen, Casino, Unterwelt, Tresor-Drone). Einstellungen & Lautstärken werden in `localStorage` gespeichert und sind standardmäßig aktiviert (Entsperrung beim ersten Klick/Tastendruck).
    - **Szenen-Resolver & Mixer-UI (`src/audio/sceneResolver.ts`, `src/App.tsx`):** Automatische, priorisierte Szenenerkennung für alle Orte, Minispiele und Spielphasen; erweiterter Audio-Mixer (Toggles + Lautstärkeregler für SID-Musik, Atmosphäre, SFX + aktiver Trackname) im Einstellungs-Popover sowie dezenter Track-Hinweis unterhalb der Karte bei unveränderter 36px-Kopfzeile.
    - `APP_VERSION` in `src/game/version.ts` auf `1.14` erhöht.

## [2026-12-08] v1.15 — Atmosphäre standardmäßig deaktiviert
- **Anfrage:** Die Atmosphäre-Einstellung (Umgebungsgeräusche) soll standardmäßig ausgeschaltet sein.
- **Umsetzung:**
    - `DEFAULT_AUDIO_SETTINGS.ambientEnabled` in `src/audio/sidAudio.ts` auf `false` gesetzt und saubere Migration auf `c64_mafia_1986_audio_v2` ergänzt (bestehende Musik-/SFX-Einstellungen bleiben erhalten).
    - `APP_VERSION` in `src/game/version.ts` auf `1.15` erhöht.

## [2026-12-08] v1.16 — Klassik-Audio-Modus (Original Mafia v1.0)
- **Anfrage:** Eine standardmäßig deaktivierte Einstellung ergänzen, die die originale Musik und Soundeffekte aus der Ursprungsversion Mafia 1.0 wiederherstellt.
- **Umsetzung:**
    - `classicMode` (Standard: `false`, persistiert in `localStorage`) in `src/audio/sidAudio.ts` ergänzt: spielt bei Aktivierung exakt die ungefilterte 3-stimmige c-Moll-Chiptune (185ms-Takt) aus v1.0 sowie rohe, direkte 8-Bit-SFX ohne Kompressor, Warmth-Filter, Echo, Auto-Ducking oder Umgebungsgeräusche.
    - Neuer 40px-Schalter **„Klassik-Audio (v1.0)“** im Einstellungs-Popover (`src/App.tsx`) inkl. angepasster Track-Anzeige und automatischer Deaktivierung des Atmosphären-Layers im v1.0-Modus.
    - `APP_VERSION` in `src/game/version.ts` auf `1.16` erhöht.



