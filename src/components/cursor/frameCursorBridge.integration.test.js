// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { attachFrameCursorBridge, collectPointerSelectors } from './frameCursorBridge.js';
import { subscribeSatzeCursorFeed } from './satzeCursorState.js';

const cleanups = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()();
  document.documentElement.classList.remove('satze-custom-cursor');
  document.getElementById('satze-frame-cursor-style')?.remove();
});

/**
 * Un frame finto con un documento vero: quanto basta al ponte (stesso sito, scalato a 0.5).
 * jsdom legge i fogli di stile solo nel documento della sua finestra: con `styled` il frame
 * usa quello (la classe del cursore allora non si può controllare, è lo stesso <html>).
 */
function fakeFrame(html, { styled = false } = {}) {
  let doc;
  if (styled) {
    doc = document;
    const box = document.createElement('div');
    box.innerHTML = html;
    document.body.append(box);
    cleanups.push(() => box.remove());
  } else {
    doc = document.implementation.createHTMLDocument('frame');
    doc.body.innerHTML = html;
  }
  const win = new EventTarget();
  win.innerWidth = 1920;
  win.location = { href: 'http://localhost/prototipi/campagna-cael/index.html?slot=0' };
  const frame = new EventTarget();
  frame.contentDocument = doc;
  frame.contentWindow = win;
  frame.clientLeft = 0;
  frame.clientTop = 0;
  frame.getBoundingClientRect = () => ({ left: 100, top: 20, width: 960, height: 540 });
  return { frame, doc, win };
}

const PAGE = `<style>
  button { cursor: pointer; }
  button:disabled { cursor: default; }
  .fan .psh.ch, .w-node { cursor: pointer; }
  .w-node::before { cursor: pointer; }
</style>
  <button id="b">Vai</button><button id="off" disabled>No</button>
  <div class="fan"><svg><g class="psh ch"><path id="shard"/></g></svg></div>
  <span class="w-node"><span id="med">tappa</span></span>
  <p id="txt">testo</p>`;

function mouse(type, target, clientX, clientY) {
  const e = new Event(type, { bubbles: true });
  Object.defineProperties(e, { clientX: { value: clientX }, clientY: { value: clientY }, target: { value: target } });
  return e;
}

it('raccoglie i selettori con cursor: pointer, senza pseudo-elementi', () => {
  const { doc } = fakeFrame(PAGE, { styled: true });
  const sel = collectPointerSelectors(doc).split(',');
  expect(sel).toContain('.fan .psh.ch');
  expect(sel).toContain('.w-node');
  expect(sel.some((s) => s.includes('::'))).toBe(false);
});

it('riporta il mouse del frame al cursore in coordinate del gioco, con il cliccabile già deciso', () => {
  const { frame, doc, win } = fakeFrame(PAGE, { styled: true });
  cleanups.push(attachFrameCursorBridge(frame));
  frame.dispatchEvent(new Event('load'));
  const got = [];
  cleanups.push(subscribeSatzeCursorFeed((type, e) => got.push({ type, ...e })));

  win.dispatchEvent(mouse('mousemove', doc.getElementById('med'), 400, 200));
  win.dispatchEvent(mouse('mousemove', doc.getElementById('shard'), 10, 10));
  win.dispatchEvent(mouse('mousemove', doc.getElementById('txt'), 0, 0));
  win.dispatchEvent(mouse('mousedown', doc.getElementById('off'), 0, 0));
  win.dispatchEvent(mouse('mouseup', doc.getElementById('b'), 0, 0));

  expect(got.map((g) => g.type)).toEqual(['move', 'move', 'move', 'down', 'up']);
  // frame largo 1920 mostrato a 960 px da (100, 20): metà scala più lo scarto
  expect([got[0].clientX, got[0].clientY]).toEqual([300, 120]);
  expect(got.map((g) => g.hot)).toEqual([true, true, false, false, true]);
});

it('nasconde il cursore di sistema nel frame solo finché il gioco usa quello custom', async () => {
  const { frame, doc } = fakeFrame(PAGE);
  document.documentElement.classList.add('satze-custom-cursor');
  cleanups.push(attachFrameCursorBridge(frame));
  frame.dispatchEvent(new Event('load'));
  expect(doc.getElementById('satze-frame-cursor-style')).not.toBeNull();
  expect(doc.documentElement.classList.contains('satze-custom-cursor')).toBe(true);

  document.documentElement.classList.remove('satze-custom-cursor');
  await new Promise((r) => setTimeout(r, 0)); // MutationObserver
  expect(doc.documentElement.classList.contains('satze-custom-cursor')).toBe(false);
});

it('passa al gioco i tasti funzione premuti nel frame, non gli altri', () => {
  const { frame, win } = fakeFrame('<p>x</p>');
  cleanups.push(attachFrameCursorBridge(frame));
  frame.dispatchEvent(new Event('load'));
  const keys = [];
  const onKey = (e) => keys.push(e.key);
  window.addEventListener('keydown', onKey);
  cleanups.push(() => window.removeEventListener('keydown', onKey));
  for (const key of ['F10', 'Escape', 'F9', 'f', 'F13']) win.dispatchEvent(new KeyboardEvent('keydown', { key }));
  expect(keys).toEqual(['F10', 'F9']);
});
