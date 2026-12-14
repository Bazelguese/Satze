/**
 * Catalogo SFX — ID stabili, path sotto public/audio.
 */

export const UI_SOUND = {
  CLICK: 'ui.click',
  CONFIRM: 'ui.confirm',
  BACK: 'ui.back',
  NAVIGATE: 'ui.navigate',
  BRUSH: 'ui.brush',
};

export const GAME_SOUND = {
  CARD_SELECT: 'game.card.select',
  CARD_DESELECT: 'game.card.deselect',
  CARD_PLACE: 'game.card.place',
  FIELD_SELECT: 'game.field.select',
  FC_TICK: 'game.fc.tick',
  LOCK_IN: 'game.lock',
  SHUFFLE: 'game.shuffle',
  CARD_DEAL: 'game.card.deal',
  DUEL_START: 'game.duel.start',
  DUEL_DEPLOY: 'game.duel.deploy',
  DUEL_POWER: 'game.duel.power',
  DUEL_FOCUS: 'game.duel.focus',
  DUEL_CLASH: 'game.duel.clash',
  DUEL_COIN: 'game.duel.coin',
  DUEL_PERFECT: 'game.duel.perfect',
  DUEL_EFFECT: 'game.duel.effect',
  DUEL_BLOCKED: 'game.duel.blocked',
  DUEL_OVERDRIVE: 'game.duel.overdrive',
  DUEL_DEFEAT: 'game.duel.defeat',
  DUEL_HP_HIT: 'game.duel.hp-hit',
  FIELD_SEAL: 'game.field.seal',
  DUEL_WIN: 'game.duel.win',
  DUEL_LOSE: 'game.duel.lose',
  DUEL_DRAW: 'game.duel.draw',
  ROUND_NEXT: 'game.round.next',
  ARMY_CONFIRM: 'game.army.confirm',
  DECK_CONFIRM: 'game.deck.confirm',
};

/** Beat cinematici Eminenza. */
export const CINEMATIC_BEATS = /** @type {const} */ (['launch', 'impact']);

/**
 * @param {string} path
 */
export function toPublicAudioUrl(path) {
  const raw = String(path || '').replace(/^\//, '');
  if (!raw) return null;
  const base =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  return base.endsWith('/') ? `${base}${raw}` : `${base}/${raw}`;
}

const FALLBACK = {
  launch: 'audio/sfx/whoosh.wav',
  impact: 'audio/sfx/impact.wav',
  ui: 'audio/sfx/ui-click.wav',
  soft: 'audio/sfx/ui-soft.wav',
  confirm: 'audio/sfx/ui-confirm.wav',
  place: 'audio/sfx/card-place.wav',
  tick: 'audio/sfx/fc-tick.wav',
  clash: 'audio/sfx/clash.wav',
  win: 'audio/sfx/win.wav',
  lose: 'audio/sfx/lose.wav',
  shuffle: 'audio/sfx/shuffle.wav',
};

/** Set della partita (ElevenLabs): code naturali, volume già bilanciato tra i file. */
const MATCH = {
  cardArrive: 'audio/sfx/match/card-arrive.mp3',
  confirm: 'audio/sfx/match/confirm.mp3',
  coin: 'audio/sfx/match/coin.mp3',
  clash: 'audio/sfx/match/clash.mp3',
  perfect: 'audio/sfx/match/perfect.mp3',
  win: 'audio/sfx/match/win.mp3',
  lose: 'audio/sfx/match/lose.mp3',
  draw: 'audio/sfx/match/draw.mp3',
  effect: 'audio/sfx/match/effect.mp3',
  blocked: 'audio/sfx/match/blocked.mp3',
  overdrive: 'audio/sfx/match/overdrive.mp3',
  defeat: 'audio/sfx/match/defeat.mp3',
  hpHit: 'audio/sfx/match/hp-hit.mp3',
  seal: 'audio/sfx/match/seal.mp3',
};

/** Interfaccia sintetizzata da codice (scripts/gen-ui-sounds.mjs): legno, kalimba, tamburo a cornice. */
const UI = {
  click: 'audio/sfx/ui/click.wav',
  navigate: 'audio/sfx/ui/navigate.wav',
  back: 'audio/sfx/ui/back.wav',
  select: 'audio/sfx/ui/select.wav',
  deselect: 'audio/sfx/ui/deselect.wav',
  roundNext: 'audio/sfx/ui/round-next.wav',
};

/** Set dei menu (ElevenLabs): carta e inchiostro, come la pennellata del menu principale. */
const MENU = {
  brush: 'audio/sfx/menu/brush.mp3',
};

/**
 * Millisecondi dall'inizio del file al colpo udibile: chi sincronizza un suono
 * con un'animazione lo anticipa di questo tanto.
 * @type {Record<string, number>}
 */
export const SOUND_HIT_MS = {
  [GAME_SOUND.DUEL_CLASH]: 850,
  [GAME_SOUND.DUEL_EFFECT]: 150,
  [GAME_SOUND.FIELD_SEAL]: 100,
};

/** @type {Record<string, string>} */
export const SOUND_CATALOG = {
  [UI_SOUND.CLICK]: UI.click,
  // le conferme dei menu usano lo stesso sigillo della conferma in partita
  [UI_SOUND.CONFIRM]: MATCH.confirm,
  [UI_SOUND.BACK]: UI.back,
  [UI_SOUND.NAVIGATE]: UI.navigate,
  [UI_SOUND.BRUSH]: MENU.brush,
  'ui.soft': UI.navigate,

  [GAME_SOUND.CARD_SELECT]: MATCH.cardArrive,
  [GAME_SOUND.CARD_DESELECT]: UI.deselect,
  [GAME_SOUND.CARD_PLACE]: MATCH.cardArrive,
  [GAME_SOUND.FIELD_SELECT]: UI.select,
  [GAME_SOUND.FC_TICK]: MATCH.coin,
  [GAME_SOUND.LOCK_IN]: MATCH.confirm,
  // GAME_SOUND.SHUFFLE: MATCH.shuffleLoop quando generato (il vecchio shuffle.wav in loop sarebbe una raffica)
  [GAME_SOUND.CARD_DEAL]: FALLBACK.place, // MATCH.cardDeal quando generato
  [GAME_SOUND.DUEL_START]: FALLBACK.launch,
  [GAME_SOUND.DUEL_DEPLOY]: FALLBACK.launch,
  [GAME_SOUND.DUEL_POWER]: FALLBACK.tick,
  [GAME_SOUND.DUEL_FOCUS]: FALLBACK.tick,
  [GAME_SOUND.DUEL_CLASH]: MATCH.clash,
  [GAME_SOUND.DUEL_COIN]: MATCH.coin,
  [GAME_SOUND.DUEL_PERFECT]: MATCH.perfect,
  [GAME_SOUND.DUEL_WIN]: MATCH.win,
  [GAME_SOUND.DUEL_LOSE]: MATCH.lose,
  [GAME_SOUND.DUEL_DRAW]: MATCH.draw,
  [GAME_SOUND.DUEL_EFFECT]: MATCH.effect,
  [GAME_SOUND.DUEL_BLOCKED]: MATCH.blocked,
  [GAME_SOUND.DUEL_OVERDRIVE]: MATCH.overdrive,
  [GAME_SOUND.DUEL_DEFEAT]: MATCH.defeat,
  [GAME_SOUND.DUEL_HP_HIT]: MATCH.hpHit,
  [GAME_SOUND.FIELD_SEAL]: MATCH.seal,
  [GAME_SOUND.ROUND_NEXT]: UI.roundNext,
  [GAME_SOUND.ARMY_CONFIRM]: FALLBACK.confirm, // MENU.armySlab quando generato
  [GAME_SOUND.DECK_CONFIRM]: FALLBACK.confirm, // MENU.deckTap quando generato

  'cinematic.LINK_AGENT.launch': FALLBACK.launch,
  'cinematic.LINK_AGENT.impact': FALLBACK.impact,
  'cinematic.VERIFY_LINK.launch': FALLBACK.launch,
  'cinematic.VERIFY_LINK.impact': FALLBACK.impact,
  'cinematic.REVEAL_OPEN.launch': FALLBACK.launch,
  'cinematic.REVEAL_OPEN.impact': FALLBACK.impact,
  'cinematic._.launch': FALLBACK.launch,
  'cinematic._.impact': FALLBACK.impact,
};

/**
 * @param {string} recipe
 * @param {'launch'|'impact'} beat
 */
export function cinematicSoundId(recipe, beat) {
  return `cinematic.${recipe}.${beat}`;
}

/**
 * @param {string} soundId
 * @returns {string|null}
 */
export function resolveSoundSrc(soundId) {
  if (!soundId || typeof soundId !== 'string') return null;
  if (SOUND_CATALOG[soundId]) return toPublicAudioUrl(SOUND_CATALOG[soundId]);
  const m = /^cinematic\.([^.]+)\.(launch|impact)$/.exec(soundId);
  if (m) return toPublicAudioUrl(FALLBACK[m[2]]);
  return null;
}
