/**
 * Catalogo musica — ID stabili, file sotto public/audio/music, e quale brano suona in quale fase.
 */

import { toPublicAudioUrl } from './soundCatalog.js';

/** Brani in loop, uno per «zona» del gioco. */
export const MUSIC_TRACK = {
  MENU: 'music.menu',
  SELECTION: 'music.selection',
  MATCH: 'music.match',
};

/** Stacchi brevi a fine partita: suonano una volta, a loop fermo. */
export const MUSIC_STINGER = {
  VICTORY: 'music.victory',
  DEFEAT: 'music.defeat',
};

/**
 * File di ogni brano. `null` = non ancora generato: quel brano tace (nessuna richiesta di rete).
 * @type {Record<string, string|null>}
 */
const MUSIC_FILES = {
  [MUSIC_TRACK.MENU]: null, // 'audio/music/menu.mp3'
  [MUSIC_TRACK.SELECTION]: null, // 'audio/music/selection.mp3'
  [MUSIC_TRACK.MATCH]: null, // 'audio/music/match.mp3'
  [MUSIC_STINGER.VICTORY]: null, // 'audio/music/victory.mp3'
  [MUSIC_STINGER.DEFEAT]: null, // 'audio/music/defeat.mp3'
};

/**
 * Volume relativo di ogni brano (moltiplica il volume musica delle opzioni): la musica di
 * partita sta sotto gli effetti del duello, il menu può stare più avanti.
 * @type {Record<string, number>}
 */
export const MUSIC_GAIN = {
  [MUSIC_TRACK.MENU]: 1,
  [MUSIC_TRACK.SELECTION]: 0.9,
  [MUSIC_TRACK.MATCH]: 0.6,
  [MUSIC_STINGER.VICTORY]: 1,
  [MUSIC_STINGER.DEFEAT]: 1,
};

/**
 * @param {string|null|undefined} id
 * @param {Record<string, string|null>} [files] solo test
 * @returns {string|null}
 */
export function resolveMusicSrc(id, files = MUSIC_FILES) {
  if (!id) return null;
  const path = files[id];
  return path ? toPublicAudioUrl(path) : null;
}

/** Fasi di menu, hub e schermate di servizio. */
const MENU_PHASES = new Set([
  'menu',
  'options',
  'gallery',
  'manual',
  'campaignSlots',
  'campaignHub',
  'tournamentHub',
  'multiplayerLobby',
  'playtestHistory',
]);

/** Preparazione: scelta di armata e mazzo. */
const SELECTION_PHASES = new Set(['selectArmy', 'selectDeck', 'previewDeck', 'deckManager', 'onlineDeckReady']);

/** Partita in corso, dalla mischiata all'ultimo duello. */
const MATCH_PHASES = new Set(['shuffleDeal', 'selectAgent', 'selectField', 'battle', 'result']);

/**
 * Brano di una fase del gioco.
 * @param {string} gamePhase
 * @returns {string|undefined} id del brano; `undefined` = la fase non cambia la musica
 *   (caricamenti, fine partita: decide chi la gestisce)
 */
export function musicTrackForPhase(gamePhase) {
  if (MENU_PHASES.has(gamePhase)) return MUSIC_TRACK.MENU;
  if (SELECTION_PHASES.has(gamePhase)) return MUSIC_TRACK.SELECTION;
  if (MATCH_PHASES.has(gamePhase)) return MUSIC_TRACK.MATCH;
  return undefined;
}

/**
 * Stacco di fine partita. Il pareggio e la partita guardata da spettatore non ne hanno:
 * la musica sfuma e basta.
 * @param {{ winner?: string, spectate?: boolean }|null|undefined} gameResult
 * @returns {string|null}
 */
export function stingerForResult(gameResult) {
  if (!gameResult || gameResult.spectate) return null;
  if (gameResult.winner === 'player') return MUSIC_STINGER.VICTORY;
  if (gameResult.winner === 'enemy') return MUSIC_STINGER.DEFEAT;
  return null;
}
