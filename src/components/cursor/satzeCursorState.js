/**
 * Bridge leggero: SatzeGame aggiorna army/inDuel; SatzeCursorHost legge lo stato.
 * Serve perché satze.jsx ha molti early-return e non può montare il cursore in un solo return.
 */

const DUEL_PHASES = new Set([
  'selectField',
  'shuffleDeal',
  'selectAgent',
  'selectFocus',
  'battle',
  'result',
  'gameOver',
]);

let state = {
  army: null,
  inDuel: false,
  enabled: true,
  /** Centro schermo della carta vera in drag, o null */
  dragCard: null,
};

const listeners = new Set();

export function isSatzeCursorDuelPhase(gamePhase) {
  return DUEL_PHASES.has(gamePhase);
}

export function getSatzeCursorProps() {
  return state;
}

export function setSatzeCursorProps(partial) {
  state = { ...state, ...partial };
  listeners.forEach((listener) => listener(state));
}

export function subscribeSatzeCursor(listener) {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

/**
 * Eventi del mouse che la finestra del gioco non vede: quelli dentro un iframe
 * (la campagna). Il ponte del frame li riporta qui già in coordinate della
 * pagina del gioco; SatzeCursor li tratta come i suoi.
 * evento: { clientX, clientY, target, hot? } — hot già deciso dal ponte.
 */
const feeds = new Set();

export function feedSatzeCursor(type, event) {
  feeds.forEach((feed) => feed(type, event));
}

export function subscribeSatzeCursorFeed(feed) {
  feeds.add(feed);
  return () => feeds.delete(feed);
}
