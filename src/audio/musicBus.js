/**
 * Bus musica: un brano in loop alla volta, dissolvenze tra brani, stacchi di fine partita.
 *
 * - Il loop non usa `el.loop`: a fine file parte una seconda copia dall'inizio e le due si
 *   incrociano, così anche un brano generato che non chiude perfettamente gira senza stacchi.
 * - Volume = volume musica delle opzioni × guadagno del brano × livello di dissolvenza.
 * - Finché il browser blocca l'autoplay il brano resta «in attesa» e parte al primo gesto.
 * - A finestra nascosta la musica si ferma e riprende al ritorno.
 * Nessuna dipendenza esterna, come soundBus.
 */

import { AUDIO_SETTINGS_CHANGED_EVENT, getAudioSettings } from './audioPreferences.js';
import { MUSIC_GAIN, resolveMusicSrc } from './musicCatalog.js';

const FADE_IN_MS = 1500;
const FADE_OUT_MS = 900;
const LOOP_XFADE_MS = 2500;
const STINGER_DUCK_MS = 400;
const TICK_MS = 40;

/**
 * @typedef {{
 *   id: string,
 *   el: HTMLAudioElement,
 *   level: number,
 *   fade: null | { from: number, to: number, t0: number, ms: number },
 *   loop: boolean,
 *   handedOff: boolean,
 *   dead: boolean,
 * }} Voice
 */

/** @type {Voice[]} */
let voices = [];
/** @type {Voice|null} brano in loop attuale */
let current = null;
/** @type {string|null} brano richiesto dall'ultima setMusicTrack */
let requestedId = null;
let timer = null;
let bound = false;
let hidden = false;
let cachedSettings = null;

function now() {
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}

function settings() {
  if (!cachedSettings) cachedSettings = getAudioSettings();
  return cachedSettings;
}

function masterVolume() {
  const s = settings();
  return s.musicMuted ? 0 : Math.min(1, Math.max(0, s.musicVolume));
}

/** @param {Voice} v */
function applyVolume(v) {
  const gain = MUSIC_GAIN[v.id] ?? 1;
  try {
    v.el.volume = Math.min(1, Math.max(0, masterVolume() * gain * v.level));
  } catch {
    /* ignore */
  }
}

/** @param {Voice} v */
function tryPlay(v) {
  if (v.dead || hidden || masterVolume() <= 0) return;
  try {
    const p = v.el.play();
    // autoplay bloccato: riprova al primo gesto (bindGestureRetry)
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    /* ignore */
  }
}

/** @param {Voice} v */
function kill(v) {
  v.dead = true;
  try {
    v.el.pause();
    v.el.removeAttribute('src');
    v.el.load();
  } catch {
    /* ignore */
  }
  voices = voices.filter((x) => x !== v);
  if (current === v) current = null;
}

function tick() {
  const t = now();
  for (const v of [...voices]) {
    if (!v.fade) continue;
    const k = Math.min(1, (t - v.fade.t0) / v.fade.ms);
    v.level = v.fade.from + (v.fade.to - v.fade.from) * k;
    applyVolume(v);
    if (k >= 1) {
      const out = v.fade.to <= 0;
      v.fade = null;
      if (out) kill(v);
    }
  }
  if (!voices.some((v) => v.fade)) {
    clearInterval(timer);
    timer = null;
  }
}

/**
 * @param {Voice} v
 * @param {number} to
 * @param {number} ms
 */
function fadeTo(v, to, ms) {
  if (!(ms > 0)) {
    v.level = to;
    v.fade = null;
    applyVolume(v);
    if (to <= 0) kill(v);
    return;
  }
  v.fade = { from: v.level, to, t0: now(), ms };
  // setInterval e non requestAnimationFrame: a scheda nascosta rAF si ferma e la dissolvenza resterebbe a metà
  if (!timer && typeof setInterval !== 'undefined') timer = setInterval(tick, TICK_MS);
}

/**
 * @param {string} id
 * @param {string} src
 * @param {{ loop: boolean, level: number }} opts
 * @returns {Voice|null}
 */
function createVoice(id, src, { loop, level }) {
  if (typeof Audio === 'undefined') return null;
  const el = new Audio();
  el.preload = 'auto';
  el.src = src;
  /** @type {Voice} */
  const v = { id, el, level, fade: null, loop, handedOff: false, dead: false };
  if (loop) {
    el.addEventListener('timeupdate', () => onLoopTime(v));
    // file troppo corto per l'incrocio, o durata ignota: a fine file riparte da capo
    el.addEventListener('ended', () => {
      if (v.dead || v.handedOff) return;
      if (current === v) {
        el.currentTime = 0;
        tryPlay(v);
      } else {
        kill(v);
      }
    });
  } else {
    el.addEventListener('ended', () => kill(v));
  }
  voices.push(v);
  applyVolume(v);
  return v;
}

/** @param {Voice} v */
function onLoopTime(v) {
  if (v.dead || v.handedOff || current !== v) return;
  const d = v.el.duration;
  if (!Number.isFinite(d) || d * 1000 < LOOP_XFADE_MS * 3) return;
  if (v.el.currentTime * 1000 < d * 1000 - LOOP_XFADE_MS) return;
  v.handedOff = true;
  const next = createVoice(v.id, v.el.getAttribute('src') || v.el.src, { loop: true, level: 0 });
  if (!next) return;
  current = next;
  tryPlay(next);
  fadeTo(next, 1, LOOP_XFADE_MS);
  fadeTo(v, 0, LOOP_XFADE_MS);
}

function onSettingsChanged() {
  cachedSettings = getAudioSettings();
  const silent = masterVolume() <= 0;
  for (const v of voices) {
    applyVolume(v);
    if (silent) {
      try {
        v.el.pause();
      } catch {
        /* ignore */
      }
    } else if (v.el.paused && !v.dead) {
      tryPlay(v);
    }
  }
}

function onVisibility() {
  hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  for (const v of voices) {
    if (hidden) {
      try {
        v.el.pause();
      } catch {
        /* ignore */
      }
    } else {
      tryPlay(v);
    }
  }
}

function onGesture() {
  // dopo un blocco dell'autoplay: il primo clic o tasto fa partire ciò che è in attesa
  for (const v of voices) if (v.el.paused) tryPlay(v);
}

function bind() {
  if (bound || typeof window === 'undefined') return;
  bound = true;
  window.addEventListener(AUDIO_SETTINGS_CHANGED_EVENT, onSettingsChanged);
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
  if (typeof document !== 'undefined') {
    hidden = document.visibilityState === 'hidden';
    document.addEventListener('visibilitychange', onVisibility);
  }
}

/**
 * Brano in loop da far suonare. Stesso brano = nessun cambio; `null` = silenzio.
 * Il brano precedente sfuma mentre il nuovo entra.
 * @param {string|null} id MUSIC_TRACK.*
 */
export function setMusicTrack(id) {
  bind();
  requestedId = id || null;
  if (current && current.id === requestedId && !current.dead) return;
  for (const v of voices) fadeTo(v, 0, FADE_OUT_MS);
  current = null;
  const src = resolveMusicSrc(requestedId);
  if (!src) return;
  const v = createVoice(requestedId, src, { loop: true, level: 0 });
  if (!v) return;
  current = v;
  tryPlay(v);
  fadeTo(v, 1, FADE_IN_MS);
}

/**
 * Stacco di fine partita: il loop sfuma in fretta e lo stacco suona una volta.
 * Il brano successivo lo sceglie la prossima setMusicTrack.
 * @param {string|null} id MUSIC_STINGER.*; `null` = solo sfumare il loop
 */
export function playMusicStinger(id) {
  bind();
  requestedId = null;
  for (const v of voices) fadeTo(v, 0, STINGER_DUCK_MS);
  current = null;
  const src = resolveMusicSrc(id);
  if (!src) return;
  const v = createVoice(id, src, { loop: false, level: 1 });
  if (v) tryPlay(v);
}

/** @param {number} [fadeMs] */
export function stopMusic(fadeMs = FADE_OUT_MS) {
  requestedId = null;
  for (const v of voices) fadeTo(v, 0, fadeMs);
  current = null;
}

/** Brano in loop richiesto ora (per debug e test). */
export function getRequestedMusicTrack() {
  return requestedId;
}

/** Solo test. */
export function __resetMusicBusForTests() {
  for (const v of [...voices]) kill(v);
  voices = [];
  current = null;
  requestedId = null;
  cachedSettings = null;
  if (timer) clearInterval(timer);
  timer = null;
}
