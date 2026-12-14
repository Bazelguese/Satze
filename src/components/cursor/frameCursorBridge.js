/**
 * Ponte tra un iframe dello stesso sito (la campagna verso Cael) e SatzeCursor.
 *
 * Il mouse dentro un iframe non arriva alla finestra del gioco: senza ponte il
 * cursore custom resta fermo dov'era e dentro il frame compare quello di sistema.
 * Il ponte:
 * - riporta mousemove / mousedown / mouseup del frame a SatzeCursor, in
 *   coordinate della pagina del gioco (il frame può essere scalato dal viewport);
 * - decide se sotto il puntatore c'è qualcosa di cliccabile, con le regole
 *   `cursor: pointer` dei fogli di stile del frame (più bottoni e link);
 * - nasconde il cursore di sistema nel frame finché il gioco usa quello custom
 *   (la classe satze-custom-cursor di <html> viene copiata nel frame);
 * - passa al gioco i tasti funzione (F9 diagnostica, F10 registratore di
 *   prestazioni): col frame a fuoco la finestra del gioco non li riceve.
 */

import { feedSatzeCursor } from './satzeCursorState';

const CURSOR_CLASS = 'satze-custom-cursor';
const STYLE_ID = 'satze-frame-cursor-style';
const BASE_HOT = ['button', 'a[href]', '[role="button"]', '[data-hot]', 'select', 'summary'];
const NOT_HOT = ':disabled,[aria-disabled="true"]';
const FUNCTION_KEY = /^F([1-9]|1[0-2])$/;

/** "a, b:is(c, d)" → ["a", "b:is(c, d)"]: virgole solo al livello più esterno. */
function splitSelectorList(text) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

/** I selettori che nel frame mettono `cursor: pointer`, utilizzabili con closest(). */
export function collectPointerSelectors(doc) {
  const found = [];
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText) {
        if (rule.style?.cursor === 'pointer') found.push(...splitSelectorList(rule.selectorText));
      } else if (rule.cssRules) {
        walk(rule.cssRules); // @media, @supports, @layer
      }
    }
  };
  for (const sheet of Array.from(doc.styleSheets || [])) {
    let rules = null;
    try {
      rules = sheet.cssRules; // i fogli di un altro sito (font) non si leggono
    } catch {
      rules = null;
    }
    if (rules) walk(rules);
  }
  const valid = [];
  for (const sel of [...BASE_HOT, ...found]) {
    if (sel.includes('::') || valid.includes(sel)) continue;
    try {
      doc.documentElement.matches(sel);
      valid.push(sel);
    } catch {
      /* selettore che closest() non accetta */
    }
  }
  return valid.join(',');
}

function frameDocument(frame) {
  try {
    return frame.contentDocument || null;
  } catch {
    return null; // frame di un altro sito: niente ponte
  }
}

/**
 * Collega il frame al cursore. Si ricollega da solo a ogni caricamento del frame.
 * Restituisce la funzione che stacca tutto.
 */
export function attachFrameCursorBridge(frame) {
  if (!frame || typeof window === 'undefined') return () => {};
  const hostRoot = document.documentElement;
  let detachDoc = null;

  const syncCursorClass = () => {
    const doc = frameDocument(frame);
    doc?.documentElement?.classList.toggle(CURSOR_CLASS, hostRoot.classList.contains(CURSOR_CLASS));
  };

  const attachDoc = () => {
    detachDoc?.();
    detachDoc = null;
    const doc = frameDocument(frame);
    const win = frame.contentWindow;
    if (!doc || !win || !doc.documentElement || win.location.href === 'about:blank') return;

    const hotSelector = collectPointerSelectors(doc);
    if (!doc.getElementById(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = `html.${CURSOR_CLASS},html.${CURSOR_CLASS} *{cursor:none!important}`;
      (doc.head || doc.documentElement).appendChild(style);
    }
    syncCursorClass();

    const isHot = (target) => {
      const el = target && target.closest ? target : target?.parentElement;
      const hot = el?.closest?.(hotSelector) || null;
      return !!hot && !hot.closest(NOT_HOT);
    };
    const toHost = (e) => {
      const rect = frame.getBoundingClientRect();
      const k = win.innerWidth ? rect.width / win.innerWidth : 1;
      return {
        clientX: rect.left + (frame.clientLeft || 0) * k + e.clientX * k,
        clientY: rect.top + (frame.clientTop || 0) * k + e.clientY * k,
        target: e.target,
        hot: isHot(e.target),
      };
    };
    const onMove = (e) => feedSatzeCursor('move', toHost(e));
    const onDown = (e) => feedSatzeCursor('down', toHost(e));
    const onUp = (e) => feedSatzeCursor('up', toHost(e));
    // durante un trascinamento nativo (i posti dell'esercito) arrivano drag*, non mousemove
    const onDrag = (e) => {
      if (e.clientX || e.clientY) onMove(e);
    };
    const onKey = (e) => {
      if (!FUNCTION_KEY.test(e.key)) return;
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: e.key, code: e.code, altKey: e.altKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, metaKey: e.metaKey, repeat: e.repeat,
      }));
    };
    win.addEventListener('keydown', onKey, true);
    win.addEventListener('mousemove', onMove, { capture: true, passive: true });
    win.addEventListener('mousedown', onDown, true);
    win.addEventListener('mouseup', onUp, true);
    win.addEventListener('dragover', onDrag, { capture: true, passive: true });
    win.addEventListener('dragend', onUp, true);
    win.addEventListener('drop', onUp, true);
    detachDoc = () => {
      try {
        win.removeEventListener('keydown', onKey, true);
        win.removeEventListener('mousemove', onMove, { capture: true });
        win.removeEventListener('mousedown', onDown, true);
        win.removeEventListener('mouseup', onUp, true);
        win.removeEventListener('dragover', onDrag, { capture: true });
        win.removeEventListener('dragend', onUp, true);
        win.removeEventListener('drop', onUp, true);
      } catch {
        /* finestra già chiusa */
      }
    };
  };

  const classObserver = new MutationObserver(syncCursorClass);
  classObserver.observe(hostRoot, { attributes: true, attributeFilter: ['class'] });
  frame.addEventListener('load', attachDoc);
  if (frameDocument(frame)?.readyState === 'complete') attachDoc();

  return () => {
    classObserver.disconnect();
    frame.removeEventListener('load', attachDoc);
    detachDoc?.();
    detachDoc = null;
  };
}
