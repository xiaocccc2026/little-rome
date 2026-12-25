import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameKey, watchSheets } from '../src/sheet-focus.js';

// Just enough of a page: a tree, focus, and events that go down and up.
function makePage() {
  const page = { listeners: [], activeElement: null, addEventListener: (type, run, capture = false) => page.listeners.push({ type, run, capture }) };
  class Node {
    constructor(tag, { id = '', className = '', ...rest } = {}, children = []) {
      Object.assign(this, { tag, id, className, hidden: false, disabled: false, inert: false, parent: null, children: [], scrolled: 0, clicks: 0 }, rest);
      this.ownerDocument = page;
      for (const child of children) { child.parent = this; this.children.push(child); }
    }
    get line() { return this.parent ? [this, ...this.parent.line] : [this]; }
    get isConnected() { return this.line.includes(page.body); }
    contains(node) { return Boolean(node?.line.includes(this)); }
    is(selector) {
      return selector.split(',').some((part) => {
        const [, up, own] = part.trim().match(/^(?:(\.\S+) )?(\S+)$/);
        if (up && !this.parent?.line.some((node) => node.is(up))) return false;
        if (own === '[inert]') return this.inert;
        if (own[0] === '#') return this.id === own.slice(1);
        if (own[0] === '.') return this.className === own.slice(1);
        return this.tag === own;
      });
    }
    closest(selector) { return this.line.find((node) => node.is(selector)) ?? null; }
    get all() { return this.children.flatMap((child) => [child, ...child.all]); }
    querySelectorAll(selector) { return this.all.filter((node) => node.is(selector)); }
    focus(options) {
      if (this.disabled || this.closest('[inert]') || !shown(this)) return;
      if (!options?.preventScroll) this.scrolled += 1;
      page.activeElement = this;
      page.send('focusin', this);
    }
    blur() { page.activeElement = page.body; }
  }
  const shown = (node) => node.line.every(({ hidden, unseen }) => !hidden && !unseen);
  page.send = (type, target, details = {}) => {
    const event = { type, target, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; }, ...details };
    for (const { run } of page.listeners.filter((one) => one.type === type && one.capture)) run(event);
    if (!event.stopped) for (const { run } of page.listeners.filter((one) => one.type === type && !one.capture)) run(event);
    return event;
  };
  const make = (tag, details, ...children) => new Node(tag, details, children);
  return { page, make, shown };
}

function game() {
  const { page, make, shown } = makePage();
  const nodes = {};
  const add = (tag, id, details, ...children) => (nodes[id] = make(tag, { id, ...details }, ...children));
  const sheet = (id, ...more) => add('section', id, { hidden: true },
    make('div', { className: 'panel-heading' }, add('button', `${id}-close`)), ...more);
  const app = add('main', 'app', {},
    add('section', 'title', { hidden: true }, add('button', 'go', { className: 'title-go' })),
    add('div', 'game', {}, add('canvas', 'canvas')),
    add('button', 'toggle'),
    add('aside', 'panel', {}, add('button', 'well'), add('button', 'open-trade')),
    add('div', 'bar', { hidden: true }, add('button', 'confirm'), add('button', 'cancel')),
    sheet('settings', add('input', 'volume')),
    sheet('trade', add('button', 'more')),
    sheet('start', add('button', 'road')),
    add('section', 'elsewhere', { hidden: true }, add('button', 'take')));
  page.body = make('body', {}, app);
  page.activeElement = page.body;
  let shut = false;
  let busy = false;
  const closed = [];
  const keys = [];
  const waiting = [];
  const close = (id) => () => { closed.push(id); nodes[id].hidden = true; };
  const watch = watchSheets({
    app, map: nodes.game, homes: '.title-go, #toggle', isShown: shown, Observer: null, later: (run) => waiting.push(run),
    drawer: { element: nodes.panel, toggle: nodes.toggle, isShut: () => shut }, isBusy: () => busy, onKey: (key) => keys.push(key),
    surfaces: [
      { element: nodes.bar, close: close('bar'), soft: true }, { element: nodes.settings, close: close('settings') },
      { element: nodes.trade, close: close('trade') }, { element: nodes.start, close: close('start'), modal: true },
      { element: nodes.elsewhere, modal: true }
    ]
  });
  const settle = () => { watch.sync(); for (const run of waiting.splice(0)) run(); };
  return {
    page, nodes, closed, keys, settle, watch,
    focused: () => page.activeElement.id ?? 'body',
    show(id) { nodes[id].hidden = false; settle(); },
    hide(id) { nodes[id].hidden = true; settle(); },
    press(key, details = {}) {
      const event = page.send('keydown', page.activeElement, { key, ...details });
      settle();
      return event;
    },
    shutPanel(value) { shut = value; settle(); },
    setBusy(value) { busy = value; }
  };
}

test('a sheet takes the focus and gives it back to the button that opened it', () => {
  const { nodes, show, focused, press, closed } = game();
  nodes['open-trade'].focus({ preventScroll: true });
  show('trade');
  assert.equal(focused(), 'trade-close');
  press('Escape');
  assert.deepEqual(closed, ['trade']);
  assert.equal(focused(), 'open-trade');
  for (const node of Object.values(nodes)) assert.equal(node.scrolled, 0, `${node.id} must not scroll`);
});

test('a sheet that chose its own button keeps it, and a click elsewhere is not undone', () => {
  const { nodes, show, hide, settle, focused } = game();
  nodes['open-trade'].focus();
  nodes.start.hidden = false;
  nodes.road.focus();
  settle();
  assert.equal(focused(), 'road');
  hide('start');
  show('trade');
  nodes.toggle.focus();
  hide('trade');
  assert.equal(focused(), 'toggle');
});

test('one Escape closes one sheet, the topmost, and nothing behind it hears the key', () => {
  const { page, nodes, show, press, closed, focused } = game();
  let heard = 0;
  page.addEventListener('keydown', ({ key }) => { if (key === 'Escape') heard += 1; });
  nodes['open-trade'].focus();
  show('trade');
  nodes.more.focus();
  show('settings');
  press('Escape');
  assert.deepEqual(closed, ['settings']);
  assert.equal(focused(), 'more');
  press('Escape', { repeat: true }); // still held down
  assert.deepEqual(closed, ['settings']);
  press('Escape');
  assert.deepEqual(closed, ['settings', 'trade']);
  assert.equal(heard, 0);
  press('Escape');
  assert.equal(heard, 1, 'with nothing open the city view gets its Escape');
});

test('Escape works when the focus is nowhere, but not on an input method', () => {
  const { page, show, press, closed } = game();
  show('settings');
  page.activeElement = page.body;
  press('Escape', { isComposing: true });
  assert.deepEqual(closed, []);
  press('Escape');
  assert.deepEqual(closed, ['settings']);
});

test('behind a modal sheet all is inert but the map, and it comes back', () => {
  const { nodes, show, hide } = game();
  show('trade');
  assert.equal(nodes.toggle.inert, false);
  show('start');
  for (const id of ['title', 'toggle', 'panel', 'bar', 'trade']) assert.equal(nodes[id].inert, true, id);
  for (const id of ['game', 'start']) assert.equal(nodes[id].inert, false, id);
  hide('start');
  for (const id of ['title', 'toggle', 'panel', 'bar', 'trade']) assert.equal(nodes[id].inert, false, id);
});

test('the card for a city played elsewhere has no way out by Escape', () => {
  const { nodes, show, press, focused, closed } = game();
  show('settings');
  show('elsewhere');
  assert.equal(focused(), 'take');
  press('Escape');
  assert.equal(nodes.elsewhere.hidden, false);
  assert.deepEqual(closed, []);
});

test('a card the opening screen hides locks nothing until it shows', () => {
  const { nodes, show, settle, focused } = game();
  nodes.title.hidden = false;
  nodes.elsewhere.unseen = true;
  show('elsewhere');
  assert.equal(nodes.title.inert, false);
  nodes.go.focus();
  nodes.title.hidden = true;
  nodes.elsewhere.unseen = false;
  settle();
  assert.equal(nodes.title.inert, true);
  assert.equal(focused(), 'take');
});

test('the closed side panel is out of reach, and closing it leads to its button', () => {
  const { nodes, shutPanel, focused } = game();
  nodes.well.focus();
  shutPanel(true);
  assert.equal(nodes.panel.inert, true);
  assert.equal(focused(), 'toggle');
  shutPanel(false);
  assert.equal(nodes.panel.inert, false);
});

test('when the way back is gone the focus still lands somewhere', () => {
  const { nodes, show, hide, shutPanel, settle, focused } = game();
  nodes['open-trade'].focus();
  shutPanel(true);
  show('trade');
  hide('trade');
  assert.equal(focused(), 'toggle');
  // From a button in a sheet that has closed: back past that sheet.
  shutPanel(false);
  nodes['open-trade'].focus();
  show('trade');
  nodes.more.focus();
  nodes.trade.hidden = true;
  nodes.start.hidden = false;
  settle();
  assert.equal(focused(), 'start-close');
  hide('start');
  assert.equal(focused(), 'open-trade');
});

test('a button that wakes up after the answer gets the focus back', () => {
  const { nodes, show, watch, settle, focused } = game();
  nodes['open-trade'].focus();
  show('start');
  nodes['open-trade'].disabled = true;
  nodes.start.hidden = true;
  watch.sync();
  nodes['open-trade'].disabled = false; // the opening screen is done asking
  settle();
  assert.equal(focused(), 'open-trade');
});

test('the order bar moves the focus for the keyboard only', () => {
  const { page, nodes, show, hide, press, focused, closed } = game();
  page.send('pointerdown', nodes.well);
  nodes.well.focus();
  show('bar');
  assert.equal(focused(), 'well');
  hide('bar');
  press('Enter');
  show('bar');
  assert.equal(focused(), 'confirm');
  press('Escape');
  assert.deepEqual(closed, ['bar']);
  assert.equal(focused(), 'well');
});

test('Space and the numbers go to the clock only from the map', () => {
  const { nodes, page, press, keys, show, hide, setBusy } = game();
  assert.equal(press(' ').prevented, true);
  press('3');
  assert.deepEqual(keys, [{ pause: true }, { speed: 2 }]);
  nodes.well.focus();
  assert.equal(press(' ').prevented, false);
  show('settings');
  page.activeElement = page.body;
  press(' ');
  hide('settings');
  nodes.well.focus();
  page.send('pointerdown', nodes.canvas); // the map takes the focus off it
  setBusy(true);
  press(' ');
  assert.equal(keys.length, 2);
  setBusy(false);
  press('1');
  assert.deepEqual(keys.at(-1), { speed: 0 });
});

test('which keys mean something', () => {
  assert.deepEqual(gameKey({ key: '6' }), { speed: 5 });
  for (const key of ['7', '0', 'a', 'Enter', 'F1']) assert.equal(gameKey({ key }), null, key);
  assert.equal(gameKey({ key: ' ', repeat: true }), null);
  assert.equal(gameKey({ key: '1', ctrlKey: true }), null);
});

test('every sheet in the page is watched, and none closes itself on Escape', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const page = read('index.html');
  const main = read('src/main.js');
  const watched = main.slice(main.indexOf('watchSheets({'));
  const dialogs = [...page.matchAll(/<section id="([\w-]+)"[^>]*role="dialog"([^>]*)>/g)];
  assert.ok(dialogs.length >= 11);
  for (const [, id, rest] of dialogs) {
    const line = watched.match(new RegExp(`\\['${id}',[^\\]]*\\]`))?.[0];
    assert.ok(line, `${id} needs a line in watchSheets`);
    assert.equal(line.includes('modal: true'), rest.includes('aria-modal="true"'), id);
  }
  for (const [, name] of main.matchAll(/from '\.\/([\w-]+(?:sheet|view))\.js'/g)) assert.doesNotMatch(read(`src/${name}.js`), /'Escape'/, name);
  // The numbers stand for the speeds in the order of the list.
  assert.equal(page.match(/<select id="speed"[\s\S]*?<\/select>/)[0].match(/<option/g).length, 6);
});
