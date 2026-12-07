declare const __BUILD_DATE__: string | undefined;

/**
 * Zentrale App-Version — wird bei jeder Änderung um +0.01 erhöht
 * (z. B. 1.01 → 1.02 → 1.03).
 */
export const APP_VERSION = '1.04';

/**
 * Automatischer Build-Zeitstempel (injiziert durch vite.config.ts beim Build).
 */
export const BUILD_DATE: string =
  typeof __BUILD_DATE__ !== 'undefined' && __BUILD_DATE__
    ? __BUILD_DATE__
    : '06.12.2026';
