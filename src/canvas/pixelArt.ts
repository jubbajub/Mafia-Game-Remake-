import { C64 } from '../game/constants';
import type { LocationId } from '../game/types';

// Prozedurale C64 VIC-II 16-Farben-Pixelgrafiken (160x64 Multicolor-Optik)

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
}

export function drawTitleSkyline(ctx: CanvasRenderingContext2D, tick: number) {
  const W = 160;
  const H = 68;
  // Nachthimmel Chicago 1925
  px(ctx, 0, 0, W, H, C64.black);
  px(ctx, 0, 0, W, 30, C64.blue);
  // Raster-Dither Übergang
  for (let x = 0; x < W; x += 2) {
    px(ctx, x, 28 + ((x / 2) % 2), 1, 2, C64.black);
    px(ctx, x + 1, 24 + ((x / 2) % 2), 1, 2, C64.lightBlue);
  }

  // Mond
  px(ctx, 130, 7, 12, 12, C64.yellow);
  px(ctx, 132, 5, 8, 16, C64.yellow);
  px(ctx, 136, 7, 6, 8, C64.blue);

  // Sterne
  const stars = [
    [14, 8], [31, 14], [52, 6], [76, 12], [95, 8], [113, 15], [150, 12],
  ];
  stars.forEach(([sx, sy], i) => {
    const col = (Math.floor(tick / 12) + i) % 3 === 0 ? C64.white : C64.cyan;
    px(ctx, sx, sy, 2, 1, col);
  });

  // Hochhäuser-Silhouetten
  const buildings = [
    { x: 0, w: 18, h: 36, c: C64.darkGrey },
    { x: 17, w: 14, h: 28, c: C64.black },
    { x: 30, w: 22, h: 42, c: C64.darkGrey },
    { x: 51, w: 16, h: 32, c: C64.brown },
    { x: 66, w: 24, h: 46, c: C64.darkGrey },
    { x: 89, w: 18, h: 34, c: C64.black },
    { x: 106, w: 20, h: 40, c: C64.darkGrey },
    { x: 125, w: 16, h: 29, c: C64.brown },
    { x: 140, w: 20, h: 38, c: C64.darkGrey },
  ];

  buildings.forEach((b, bi) => {
    const by = 52 - b.h;
    px(ctx, b.x, by, b.w, b.h, b.c);
    px(ctx, b.x, by, b.w, 1, C64.midGrey);
    // Fenster
    for (let wy = by + 4; wy < 48; wy += 5) {
      for (let wx = b.x + 3; wx < b.x + b.w - 3; wx += 4) {
        const lit = (wx * 7 + wy * 3 + bi * 11) % 5 !== 0;
        if (lit) {
          const blink = (wx + wy + Math.floor(tick / 25)) % 19 === 0;
          px(ctx, wx, wy, 2, 2, blink ? C64.black : C64.yellow);
        }
      }
    }
  });

  // Straße
  px(ctx, 0, 52, W, 16, C64.darkGrey);
  px(ctx, 0, 52, W, 1, C64.lightGrey);
  // Gestrichelte Mittellinie
  const dashOffset = (tick * 2) % 16;
  for (let x = -16; x < W + 16; x += 16) {
    px(ctx, x - dashOffset, 60, 8, 1, C64.yellow);
  }

  // Fahrender 1920er Gangster-Cadillac
  const carX = ((tick * 1.4) % (W + 40)) - 34;
  drawVintageCar(ctx, carX, 51, C64.black, C64.yellow);

  // Verfolgender Polizeiwagen (alle paar Sekunden)
  const copX = ((tick * 1.4 - 46 + (W + 40)) % (W + 40)) - 34;
  drawVintageCar(ctx, copX, 53, C64.blue, C64.white);
  const flash = Math.floor(tick / 5) % 2 === 0;
  px(ctx, copX + 10, 50, 3, 2, flash ? C64.lightRed : C64.cyan);

  // Gangster-Silhouette links mit Fedora & Tommy Gun
  px(ctx, 10, 39, 10, 2, C64.black); // Hutkrempe
  px(ctx, 12, 36, 6, 3, C64.black); // Hut
  px(ctx, 12, 38, 6, 1, C64.lightRed); // Hutband
  px(ctx, 13, 41, 4, 3, C64.lightRed); // Gesicht
  px(ctx, 11, 44, 8, 10, C64.black); // Mantel
  px(ctx, 14, 44, 2, 6, C64.white); // Hemd
  px(ctx, 18, 46, 10, 2, C64.midGrey); // Tommy Gun Lauf
  px(ctx, 21, 48, 3, 3, C64.darkGrey); // Trommelmagazin
}

function drawVintageCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  body: string,
  trim: string
) {
  px(ctx, x + 4, y, 12, 4, body);
  px(ctx, x + 6, y + 1, 3, 2, C64.cyan);
  px(ctx, x + 11, y + 1, 3, 2, C64.cyan);
  px(ctx, x, y + 4, 22, 4, body);
  px(ctx, x, y + 5, 22, 1, trim);
  // Scheinwerfer
  px(ctx, x + 22, y + 5, 6, 2, C64.yellow);
  // Räder
  px(ctx, x + 3, y + 7, 4, 3, C64.black);
  px(ctx, x + 4, y + 8, 2, 1, C64.lightGrey);
  px(ctx, x + 15, y + 7, 4, 3, C64.black);
  px(ctx, x + 16, y + 8, 2, 1, C64.lightGrey);
}

export function drawLocationScene(
  ctx: CanvasRenderingContext2D,
  locId: LocationId,
  tick: number
) {
  const W = 160;
  const H = 56;
  px(ctx, 0, 0, W, H, C64.black);

  // Grund-Himmel & Boden
  px(ctx, 0, 0, W, 38, C64.blue);
  px(ctx, 0, 38, W, 18, C64.darkGrey);
  px(ctx, 0, 38, W, 1, C64.lightGrey);

  switch (locId) {
    case 'bank': {
      // Marmor-Fassade mit Säulen & Tresor-Symbol
      px(ctx, 24, 12, 112, 26, C64.lightGrey);
      px(ctx, 20, 8, 120, 5, C64.yellow);
      for (let x = 30; x <= 122; x += 18) {
        px(ctx, x, 13, 6, 25, C64.white);
        px(ctx, x + 5, 13, 1, 25, C64.midGrey);
      }
      px(ctx, 70, 22, 20, 16, C64.brown);
      px(ctx, 78, 28, 4, 4, C64.yellow);
      // Goldbarren-Akzent
      px(ctx, 74, 9, 12, 3, C64.brown);
      break;
    }
    case 'police': {
      px(ctx, 26, 10, 108, 28, C64.midGrey);
      px(ctx, 26, 10, 108, 4, C64.lightBlue);
      // Gitterfenster
      for (let x = 34; x <= 116; x += 22) {
        px(ctx, x, 18, 12, 8, C64.black);
        for (let bx = x + 2; bx < x + 12; bx += 3) {
          px(ctx, bx, 18, 1, 8, C64.lightGrey);
        }
      }
      // Polizeiwagen & Sirene
      const flash = Math.floor(tick / 6) % 2 === 0;
      px(ctx, 76, 6, 8, 4, flash ? C64.lightRed : C64.cyan);
      drawVintageCar(ctx, 18, 37, C64.blue, C64.white);
      break;
    }
    case 'casino': {
      px(ctx, 0, 0, W, 38, C64.black);
      px(ctx, 22, 10, 116, 28, C64.red);
      px(ctx, 26, 14, 108, 24, C64.purple);
      // Blinkende Glühbirnen
      for (let x = 24; x <= 134; x += 8) {
        const on = (x / 8 + Math.floor(tick / 6)) % 2 === 0;
        px(ctx, x, 11, 3, 2, on ? C64.yellow : C64.orange);
      }
      // Rouletterad-Deko
      px(ctx, 64, 18, 32, 16, C64.green);
      px(ctx, 72, 20, 16, 12, C64.yellow);
      px(ctx, 75, 22, 10, 8, C64.red);
      px(ctx, 78, 24, 4, 4, C64.black);
      break;
    }
    case 'weapons': {
      px(ctx, 0, 0, W, 38, C64.brown);
      px(ctx, 16, 12, 128, 26, C64.black);
      px(ctx, 16, 10, 128, 2, C64.red);
      // Großes Tommy-Gun Pixel-Display an der Wand
      px(ctx, 40, 22, 62, 5, C64.lightGrey);
      px(ctx, 28, 24, 14, 6, C64.orange); // Kolben
      px(ctx, 62, 27, 12, 8, C64.midGrey); // Trommelmagazin
      px(ctx, 48, 27, 5, 6, C64.orange); // Griff
      // Dynamitstangen
      px(ctx, 114, 21, 14, 3, C64.lightRed);
      px(ctx, 114, 25, 14, 3, C64.lightRed);
      px(ctx, 128, 23, 5, 1, C64.yellow);
      break;
    }
    case 'garage': {
      px(ctx, 18, 12, 124, 26, C64.midGrey);
      px(ctx, 26, 18, 56, 20, C64.black);
      px(ctx, 90, 18, 44, 20, C64.black);
      px(ctx, 18, 10, 124, 3, C64.cyan);
      drawVintageCar(ctx, 42, 31, C64.red, C64.yellow);
      drawVintageCar(ctx, 102, 31, C64.green, C64.white);
      break;
    }
    case 'pub_angel':
    case 'harbor_bar': {
      px(ctx, 0, 0, W, 38, C64.black);
      px(ctx, 20, 12, 120, 26, locId === 'harbor_bar' ? C64.brown : C64.orange);
      // Fässer
      for (let x = 28; x <= 60; x += 14) {
        px(ctx, x, 26, 10, 12, C64.brown);
        px(ctx, x, 29, 10, 1, C64.lightGrey);
        px(ctx, x, 34, 10, 1, C64.lightGrey);
      }
      // Leuchtendes Bar-Fenster
      px(ctx, 82, 18, 48, 12, C64.yellow);
      px(ctx, 90, 22, 6, 8, C64.black);
      px(ctx, 108, 21, 6, 9, C64.black);
      if (locId === 'harbor_bar') {
        // Wasserwellen
        px(ctx, 0, 44, W, 12, C64.blue);
        for (let x = (tick * 2) % 16; x < W; x += 16) {
          px(ctx, x, 48, 6, 1, C64.cyan);
        }
      }
      break;
    }
    case 'cityhall': {
      px(ctx, 20, 14, 120, 24, C64.white);
      px(ctx, 64, 4, 32, 10, C64.lightGrey);
      px(ctx, 76, 1, 8, 3, C64.yellow);
      for (let x = 28; x <= 124; x += 16) {
        px(ctx, x, 16, 5, 22, C64.lightGrey);
      }
      px(ctx, 72, 24, 16, 14, C64.red);
      break;
    }
    case 'hospital': {
      px(ctx, 28, 10, 104, 28, C64.white);
      // Rotes Kreuz
      px(ctx, 76, 14, 8, 20, C64.red);
      px(ctx, 70, 20, 20, 8, C64.red);
      break;
    }
    case 'forger': {
      px(ctx, 0, 0, W, 38, C64.black);
      px(ctx, 24, 12, 112, 26, C64.darkGrey);
      // Druckpresse & grüne Blüten
      px(ctx, 50, 18, 60, 16, C64.purple);
      const offset = Math.floor(tick / 4) % 10;
      px(ctx, 56 + offset, 23, 14, 6, C64.lightGreen);
      px(ctx, 84 - offset, 23, 14, 6, C64.lightGreen);
      break;
    }
    case 'loanshark': {
      px(ctx, 0, 0, W, 38, C64.black);
      px(ctx, 30, 12, 100, 26, C64.brown);
      px(ctx, 36, 18, 88, 14, C64.black);
      // Goldene Dollar-Stapel
      for (let i = 0; i < 5; i++) {
        px(ctx, 46 + i * 14, 26 - i * 1, 10, 6 + i, C64.yellow);
      }
      break;
    }
    case 'jeweler': {
      px(ctx, 26, 12, 108, 26, C64.blue);
      px(ctx, 34, 18, 92, 14, C64.black);
      // Funkelnder Diamant
      const sparkle = Math.floor(tick / 8) % 2 === 0;
      px(ctx, 74, 20, 12, 4, sparkle ? C64.white : C64.cyan);
      px(ctx, 76, 24, 8, 3, C64.cyan);
      px(ctx, 78, 27, 4, 2, C64.lightBlue);
      break;
    }
    case 'station':
    case 'subway': {
      px(ctx, 0, 32, W, 4, C64.midGrey);
      // Zug / U-Bahn fährt durch
      const tx = ((tick * 2) % (W + 80)) - 70;
      px(ctx, tx, 20, 64, 12, locId === 'station' ? C64.brown : C64.lightGrey);
      for (let wx = tx + 6; wx < tx + 58; wx += 10) {
        px(ctx, wx, 23, 6, 4, C64.yellow);
      }
      px(ctx, 0, 36, W, 2, C64.black);
      break;
    }
    default: {
      // Hotel / Läden
      px(ctx, 22, 10, 116, 28, locId === 'hotel' ? C64.purple : C64.green);
      for (let wy = 14; wy < 32; wy += 6) {
        for (let wx = 30; wx < 126; wx += 12) {
          px(ctx, wx, wy, 6, 4, C64.yellow);
        }
      }
      px(ctx, 70, 26, 20, 12, C64.red);
      break;
    }
  }
}

export function drawShootoutScene(
  ctx: CanvasRenderingContext2D,
  tick: number,
  playerFlash: boolean,
  enemyFlash: boolean,
  explosionFlash: boolean,
  enemyType: 'police' | 'guard' | 'rival' | 'mayor' | 'armored'
) {
  const W = 160;
  const H = 64;
  px(ctx, 0, 0, W, H, explosionFlash ? C64.yellow : C64.black);
  if (explosionFlash) {
    px(ctx, 90, 14, 48, 36, C64.orange);
    px(ctx, 100, 20, 28, 24, C64.white);
    return;
  }

  // Gasse bei Nacht
  px(ctx, 0, 0, W, 36, C64.blue);
  px(ctx, 0, 36, W, 28, C64.darkGrey);
  px(ctx, 0, 10, 26, 26, C64.brown);
  px(ctx, 134, 8, 26, 28, C64.brown);
  // Straßenlaterne
  px(ctx, 78, 8, 3, 28, C64.midGrey);
  px(ctx, 74, 8, 11, 3, C64.yellow);

  // Spieler-Deckung (Auto links)
  drawVintageCar(ctx, 14, 40, C64.black, C64.yellow);
  // Spieler-Gangster
  px(ctx, 26, 30, 8, 2, C64.yellow);
  px(ctx, 28, 27, 4, 3, C64.yellow);
  px(ctx, 28, 32, 4, 3, C64.lightRed);
  px(ctx, 26, 35, 8, 7, C64.black);
  px(ctx, 34, 36, 10, 2, C64.lightGrey);
  if (playerFlash) {
    px(ctx, 44, 34, 8, 6, C64.yellow);
    px(ctx, 46, 35, 5, 4, C64.white);
    px(ctx, 54, 36, 46, 1, C64.yellow);
  }

  // Gegner rechts
  const enemyCol =
    enemyType === 'police'
      ? C64.lightBlue
      : enemyType === 'armored'
      ? C64.lightGrey
      : enemyType === 'mayor'
      ? C64.white
      : C64.lightRed;

  if (enemyType === 'police' || enemyType === 'armored') {
    drawVintageCar(ctx, 112, 40, enemyType === 'police' ? C64.blue : C64.midGrey, C64.white);
    if (enemyType === 'police') {
      const s = Math.floor(tick / 5) % 2 === 0;
      px(ctx, 122, 37, 4, 2, s ? C64.lightRed : C64.cyan);
    }
  } else {
    px(ctx, 114, 42, 22, 10, C64.orange); // Holzkisten
  }

  px(ctx, 120, 30, 8, 2, enemyCol);
  px(ctx, 122, 27, 4, 3, enemyCol);
  px(ctx, 122, 32, 4, 3, C64.lightRed);
  px(ctx, 120, 35, 8, 7, enemyCol);
  px(ctx, 110, 36, 10, 2, C64.lightGrey);
  if (enemyFlash) {
    px(ctx, 102, 34, 8, 6, C64.lightRed);
    px(ctx, 104, 35, 4, 4, C64.yellow);
    px(ctx, 52, 36, 48, 1, C64.lightRed);
  }
}
