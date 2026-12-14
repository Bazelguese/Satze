#!/usr/bin/env node
/**
 * Suoni semplici dell'interfaccia, sintetizzati da codice (nessun campione esterno).
 * Palette «rituale»: legno, pizzicato tipo kalimba, tamburo a cornice, carta.
 *
 *   node scripts/gen-ui-sounds.mjs        → public/audio/sfx/ui/*.wav
 *
 * Deterministico (rumore da seme fisso): rigenerare dà gli stessi file.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../public/audio/sfx/ui');

// ── primitive ────────────────────────────────────────────────────────────────

function buffer(seconds) {
  return new Float32Array(Math.ceil(seconds * SR));
}

/** Rumore bianco deterministico (xorshift). */
function makeNoise(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) / 0xffffffff) * 2 - 1;
  };
}

/** Somma in `buf` a partire da `at` secondi. */
function mix(buf, src, at = 0, gain = 1) {
  const o = Math.round(at * SR);
  for (let i = 0; i < src.length && o + i < buf.length; i += 1) buf[o + i] += src[i] * gain;
  return buf;
}

/** Dissolvenza finale di ogni componente: un taglio netto a metà decadimento è un clic. */
function tailFade(out, seconds = 0.03) {
  const n = Math.min(out.length, Math.round(seconds * SR));
  for (let i = 0; i < n; i += 1) out[out.length - 1 - i] *= i / n;
  return out;
}

/** Sinusoide smorzata con eventuale caduta di intonazione. */
function dampedSine({ freq, decay, seconds, endFreq = freq, glideTime = 0.03, phase = 0 }) {
  const out = buffer(seconds);
  let ph = phase;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / SR;
    const g = glideTime > 0 ? Math.min(1, t / glideTime) : 1;
    const f = freq + (endFreq - freq) * (1 - Math.exp(-4 * g)) / (1 - Math.exp(-4));
    ph += (2 * Math.PI * f) / SR;
    out[i] = Math.sin(ph) * Math.exp(-t / decay);
  }
  return tailFade(out);
}

/** Filtro passa-banda biquad (RBJ), in place. */
function bandpass(buf, freq, q) {
  const w = (2 * Math.PI * freq) / SR;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b2 = -alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buf.length; i += 1) {
    const x = buf[i];
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

/** Raffica di rumore filtrato con attacco e decadimento. */
function noiseBurst({ seconds, attack, decay, freq, q, seed }) {
  const rnd = makeNoise(seed);
  const out = buffer(seconds);
  for (let i = 0; i < out.length; i += 1) out[i] = rnd();
  bandpass(out, freq, q);
  for (let i = 0; i < out.length; i += 1) {
    const t = i / SR;
    const env = t < attack ? t / attack : Math.exp(-(t - attack) / decay);
    out[i] *= env;
  }
  return tailFade(out, Math.min(0.03, seconds / 4));
}

/** Blocco di legno: due modi inarmonici + clic di rumore iniziale. */
function woodKnock({ freq, decay = 0.022, seconds = 0.09, bright = 1, seed = 7 }) {
  const out = buffer(seconds);
  mix(out, dampedSine({ freq, decay, seconds }), 0, 1);
  mix(out, dampedSine({ freq: freq * 2.71, decay: decay * 0.55, seconds }), 0, 0.45 * bright);
  mix(out, noiseBurst({ seconds: 0.012, attack: 0.0005, decay: 0.002, freq: freq * 3, q: 1.2, seed }), 0, 0.5 * bright);
  return out;
}

/** Pizzicato tipo kalimba: fondamentale lunga + parziale metallica breve. */
function kalimba({ freq, decay = 0.28, seconds = 0.6, seed = 3 }) {
  const out = buffer(seconds);
  mix(out, dampedSine({ freq, decay, seconds }), 0, 1);
  mix(out, dampedSine({ freq: freq * 5.4, decay: 0.018, seconds }), 0, 0.35);
  mix(out, dampedSine({ freq: freq * 2, decay: decay * 0.4, seconds }), 0, 0.12);
  mix(out, noiseBurst({ seconds: 0.01, attack: 0.0003, decay: 0.0015, freq: freq * 4, q: 2, seed }), 0, 0.25);
  return out;
}

/** Tamburo a cornice morbido: caduta di intonazione + pelle. */
function frameDrum({ freq = 120, endFreq = 68, decay = 0.16, seconds = 0.5, seed = 11 }) {
  const out = buffer(seconds);
  mix(out, dampedSine({ freq, endFreq, glideTime: 0.06, decay, seconds }), 0, 1);
  mix(out, noiseBurst({ seconds: 0.08, attack: 0.001, decay: 0.012, freq: 900, q: 0.8, seed }), 0, 0.18);
  return out;
}

/** Fruscio di carta: rumore passa-banda con attacco morbido. */
function paperSwish({ seconds = 0.14, freq = 3200, q = 0.9, attack = 0.02, decay = 0.035, seed = 5 }) {
  return noiseBurst({ seconds, attack, decay, freq, q, seed });
}

// ── finitura ─────────────────────────────────────────────────────────────────

/** Dissolvenze minime per evitare clic, poi normalizzazione al picco in dBFS. */
function finish(buf, peakDb) {
  const fadeIn = Math.round(0.0015 * SR);
  const fadeOut = Math.round(0.01 * SR);
  for (let i = 0; i < fadeIn && i < buf.length; i += 1) buf[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut && i < buf.length; i += 1) buf[buf.length - 1 - i] *= i / fadeOut;
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0 ? 10 ** (peakDb / 20) / peak : 1;
  for (let i = 0; i < buf.length; i += 1) buf[i] *= gain;
  return buf;
}

function wav(buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i += 1) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

// ── suoni ────────────────────────────────────────────────────────────────────

const SOUNDS = {
  /** Clic generico: legno secco e chiaro. */
  click: () => finish(woodKnock({ freq: 1250, decay: 0.02, seconds: 0.08 }), -3.5),

  /** Spostamento del cursore: tocco di legno più leggero e corto (suona spesso). */
  navigate: () => finish(woodKnock({ freq: 1700, decay: 0.012, seconds: 0.05, bright: 0.6, seed: 9 }), -9),

  /** Indietro: due colpi di legno che scendono. */
  back: () => {
    const out = buffer(0.17);
    mix(out, woodKnock({ freq: 1150, decay: 0.018, seconds: 0.08 }), 0, 0.8);
    mix(out, woodKnock({ freq: 820, decay: 0.022, seconds: 0.09, seed: 13 }), 0.065, 1);
    return finish(out, -5.5);
  },

  /** Selezione del campo: pizzicato di kalimba con attacco di legno. */
  select: () => {
    const out = buffer(0.55);
    mix(out, kalimba({ freq: 659.25, seconds: 0.55 }), 0, 1);
    mix(out, woodKnock({ freq: 1400, decay: 0.01, seconds: 0.04, bright: 0.5 }), 0, 0.35);
    return finish(out, -6);
  },

  /** Carta rimessa in mano: fruscio breve che si chiude con un tocco basso. */
  deselect: () => {
    const out = buffer(0.16);
    mix(out, paperSwish({ seconds: 0.12, freq: 2600, attack: 0.025, decay: 0.03 }), 0, 1);
    mix(out, woodKnock({ freq: 600, decay: 0.02, seconds: 0.08, bright: 0.3, seed: 17 }), 0.06, 0.5);
    return finish(out, -9);
  },

  /** Nuovo round: colpo di tamburo a cornice e due note di kalimba che salgono. */
  'round-next': () => {
    const out = buffer(0.95);
    mix(out, frameDrum({}), 0, 1);
    mix(out, kalimba({ freq: 440, seconds: 0.6, seed: 21 }), 0.02, 0.45);
    mix(out, kalimba({ freq: 659.25, seconds: 0.7, seed: 23 }), 0.16, 0.5);
    return finish(out, -8);
  },
};

mkdirSync(OUT_DIR, { recursive: true });
for (const [name, render] of Object.entries(SOUNDS)) {
  const file = resolve(OUT_DIR, `${name}.wav`);
  writeFileSync(file, wav(render()));
  console.log(`scritto ${file}`);
}
