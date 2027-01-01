import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { isApple, isNewer, keepForOffline, offerInstall, versionIn, watchForUpdate } from '../src/offline.js';
import { pictureUrl } from '../src/picture-url.js';
import { decodePng } from '../tools/png.mjs';
import { pictures } from '../tools/offline-list.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const index = read('index.html');
const VERSION = versionIn(index);
const HOME = 'https://example.org/little-rome/';

// sw.js as a browser runs it: this repo is the site, `net` can change it.
function worker({ version = VERSION, boxes = new Map(), net = {} } = {}) {
  const listeners = {};
  const asked = [];
  const answerFor = async (request, options = {}) => {
    const url = new URL(request.url ?? request);
    asked.push({ href: url.href, cache: options.cache });
    if (net.down) throw new TypeError('Failed to fetch');
    if (net.silent) return new Promise(() => {});
    if (net.answer) { const own = net.answer(url); if (own) return own; }
    if (url.origin !== new URL(HOME).origin) return new Response('phaser');
    const path = url.pathname.slice('/little-rome/'.length) || 'index.html';
    return existsSync(new URL(path, root)) ? new Response(readFileSync(new URL(path, root))) : new Response('', { status: 404 });
  };
  const caches = {
    open: async (name) => {
      if (!boxes.has(name)) boxes.set(name, new Map());
      const box = boxes.get(name);
      return { put: async (address, response) => { box.set(address, response); }, match: async (address) => box.get(address)?.clone() };
    },
    has: async (name) => boxes.has(name),
    keys: async () => [...boxes.keys()],
    delete: async (name) => boxes.delete(name)
  };
  const self = {
    location: `${HOME}sw.js?v=${version}`, addEventListener: (type, run) => { listeners[type] = run; },
    skipWaiting: async () => {}, clients: { claim: async () => {} }
  };
  vm.runInNewContext(read('sw.js'), {
    self, caches, fetch: answerFor, URL, Response, clearTimeout, setTimeout: (run) => setTimeout(run, 5)
  });
  const wait = async (type) => { let done; listeners[type]({ waitUntil: (promise) => { done = promise; } }); await done; };
  const ask = async (address, { mode = 'no-cors', method = 'GET' } = {}) => {
    let answer = null;
    listeners.fetch({ request: { url: new URL(address, HOME).href, mode, method }, respondWith: (promise) => { answer = promise; } });
    return answer && (await answer).text();
  };
  return { boxes, asked, net, install: () => wait('install'), activate: () => wait('activate'), ask };
}
const installed = async (options) => { const w = worker(options); await w.install(); await w.activate(); return w; };

test('the pictures sw.js keeps are exactly the pictures there are', () => {
  const listed = [...read('sw.js').matchAll(/'(assets\/[^']+)'/g)].map(([, path]) => path);
  assert.deepEqual(listed, pictures(), 'run node tools/offline-list.mjs');
});

test('one visit keeps the page, every script, every picture and Phaser', async () => {
  const { boxes } = await installed();
  const kept = [...boxes.get(`little-rome-${VERSION}`).keys()];
  const scripts = Object.values(JSON.parse(index.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports).map((path) => path.slice(2));
  // Phaser is in the project, not on a CDN (#202).
  const phaser = index.match(/src="(vendor\/phaser[^"]+)"/)[1];
  assert.ok(!index.includes('cdn.jsdelivr.net'));
  const wanted = [HOME, ...[`src/main.js?v=${VERSION}`, phaser, ...scripts, `assets/atlas/atlas.json?v=${VERSION}`, ...pictures().map((path) => `${path}?v=${VERSION}`)].map((path) => HOME + path)];
  assert.deepEqual(kept.sort(), wanted.sort());
});

test('every picture is asked for with the version, so new code never meets an old picture', () => {
  for (const file of ['src/main.js', 'index.html']) {
    for (const [, address] of read(file).matchAll(/[`"](assets\/(?!app\/)[^`"]+)[`"]/g)) {
      assert.match(address, file === 'index.html' ? new RegExp(`\\.png\\?v=${VERSION.replaceAll('.', '\\.')}$`) : /\.(?:png|json)\?v=\$\{APP_VERSION\}$/, address);
    }
  }
});

// Any other script asks through pictureUrl(). These two only name files;
// their sheets do the asking.
const NAMES_ONLY = ['codex.js', 'postcard.js'];
test('no script forgets the version of a picture', () => {
  for (const file of readdirSync(new URL('../src/', import.meta.url)).filter((name) => name.endsWith('.js') && !NAMES_ONLY.includes(name))) {
    read(`src/${file}`).split('\n').forEach((line, index) => {
      if (/^\s*\/\//.test(line)) return;
      const asked = [...line.matchAll(/[`'"]assets\/(?!app\/)/g)].length;
      const versioned = [...line.matchAll(/pictureUrl\([`'"]assets\/|\.(?:png|json)\?v=\$\{APP_VERSION\}/g)].length;
      assert.ok(versioned >= asked, `src/${file}:${index + 1}`);
    });
  }
  // On the site the module has the version in its own address.
  assert.equal(pictureUrl('assets/ui/a.png'), 'assets/ui/a.png');
});

test('without a network the kept game opens, whatever is in the address', async () => {
  const w = await installed();
  w.net.down = true;
  for (const address of ['./', 'index.html', './?v=0.2.1', './?perf=1']) {
    assert.equal(await w.ask(address, { mode: 'navigate' }), index, address);
  }
  assert.equal(await w.ask(`src/main.js?v=${VERSION}`), read('src/main.js'));
});

test('the page comes from the network first, past the browser cache', async () => {
  const w = await installed();
  w.net.answer = (url) => (url.href === HOME ? new Response('the new page') : null);
  assert.equal(await w.ask('./', { mode: 'navigate' }), 'the new page');
  assert.equal(w.asked.at(-1).cache, 'no-cache');
  // An error page or a network that says nothing: the kept one.
  w.net.answer = () => new Response('sorry', { status: 503 });
  assert.equal(await w.ask('./', { mode: 'navigate' }), index);
  w.net.silent = true;
  assert.equal(await w.ask('./', { mode: 'navigate' }), index);
});

test('files of another version are none of this one\'s business', async () => {
  const w = await installed();
  assert.equal(await w.ask('src/main.js?v=9.9.9'), null);
  assert.equal(await w.ask('assets/buildings/arch.png?v=9.9.9'), null);
  assert.equal(await w.ask('assets/buildings/arch.png'), null);
  assert.equal(await w.ask('./?sw=off', { mode: 'navigate' }), null);
  assert.equal(await w.ask('docs/plan.md', { mode: 'navigate' }), null);
});

test('a site that has moved on, or is half way there, is not kept', async () => {
  const moved = worker({ version: '0.0.1' });
  await assert.rejects(moved.install(), /moved on/);
  const half = worker({ net: { answer: (url) => (url.pathname.endsWith('main.js') ? new Response("APP_VERSION = '0.0.1'") : null) } });
  await assert.rejects(half.install(), /updating/);
  const missing = worker({ net: { answer: (url) => (url.pathname.endsWith('arch.png') ? new Response('', { status: 404 }) : null) } });
  await assert.rejects(missing.install(), /404/);
  for (const { boxes } of [moved, half, missing]) assert.equal(boxes.size, 0);
});

test('a new version takes the old copy away and nothing else', async () => {
  const boxes = new Map([['little-rome-0.0.1', new Map()], ['another-page', new Map()]]);
  await installed({ boxes });
  assert.deepEqual([...boxes.keys()], ['another-page', `little-rome-${VERSION}`]);
});

test('newer means newer, by number', () => {
  assert.ok(isNewer('0.2.100', '0.2.74') && isNewer('0.3.0', '0.2.99') && isNewer('1.0.0', '0.9.9'));
  for (const [a, b] of [['0.2.74', '0.2.74'], ['0.2.9', '0.2.74'], [null, '0.2.74']]) assert.ok(!isNewer(a, b));
});

function fakePage(html) {
  const heard = {};
  const page = {
    heard, asked: 0, html,
    fetch: async () => { page.asked += 1; if (!page.html) throw new TypeError('offline'); return new Response(page.html); },
    document: { visibilityState: 'visible', addEventListener: (type, run) => { heard[type] = run; } },
    addEventListener: (type, run) => { heard[type] = run; }, setInterval() {},
    matchMedia: () => ({ matches: false }), navigator: { userAgent: 'Android' }, location: { href: HOME }
  };
  return page;
}

test('the player hears about a new version once, and not about this one', async () => {
  const page = fakePage(index);
  const news = [];
  let time = 0;
  const look = watchForUpdate({ version: VERSION, onNew: (found) => news.push(found), page, now: () => time });
  await look();
  await look();
  assert.deepEqual([news.length, page.asked], [0, 1], 'not more than once a minute');
  time += 61000;
  page.html = null;
  await look();
  time += 61000;
  page.html = index.replaceAll(VERSION, '9.9.9');
  await look();
  time += 61000;
  await look();
  assert.deepEqual([news, page.asked], [['9.9.9'], 3]);
});

test('a browser without service workers, or one that refuses, just plays', async () => {
  const page = fakePage(index);
  assert.equal(await keepForOffline({ version: VERSION, page }), false);
  page.navigator.serviceWorker = { register: async () => { throw new Error('no'); } };
  assert.equal(await keepForOffline({ version: VERSION, page }), false);
  const calls = [];
  page.navigator.serviceWorker.register = async (...args) => { calls.push(args); };
  assert.equal(await keepForOffline({ version: VERSION, page }), true);
  assert.deepEqual(calls, [[`sw.js?v=${VERSION}`, { updateViaCache: 'none' }]]);
  page.location.href = `${HOME}?sw=off`;
  assert.equal(await keepForOffline({ version: VERSION, page }), false);
});

test('install: Android gets the prompt, an iPhone the steps, an installed game nothing', async () => {
  const setUp = (navigator, matches = false) => {
    const page = Object.assign(fakePage(index), { navigator, matchMedia: () => ({ matches }) });
    const button = { hidden: true, addEventListener: (_, run) => { button.press = run; } };
    const steps = { hidden: true };
    offerInstall({ button, steps, onInstalled() {}, page });
    return { page, button, steps };
  };
  const android = setUp({ userAgent: 'Android' });
  assert.ok(android.button.hidden);
  let prompts = 0;
  android.page.heard.beforeinstallprompt({ preventDefault() {}, prompt: async () => { prompts += 1; } });
  assert.ok(!android.button.hidden);
  await android.button.press();
  assert.deepEqual([prompts, android.button.hidden, android.steps.hidden], [1, true, true]);
  const iphone = setUp({ userAgent: 'iPhone' });
  assert.ok(!iphone.button.hidden);
  await iphone.button.press();
  assert.ok(!iphone.steps.hidden);
  assert.ok(setUp({ userAgent: 'iPhone', standalone: true }).button.hidden);
  assert.ok(isApple({ userAgent: 'Macintosh', maxTouchPoints: 5 }) && !isApple({ userAgent: 'Macintosh', maxTouchPoints: 0 }));
});

test('the manifest works under any address, with icons of the size they claim', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(index.includes('<link rel="manifest" href="manifest.webmanifest">'));
  assert.deepEqual([manifest.start_url, manifest.scope, manifest.id], ['./', './', './']);
  for (const { src, sizes } of manifest.icons) {
    const { width, height } = decodePng(readFileSync(new URL(src, root)));
    assert.equal(`${width}x${height}`, sizes, src);
  }
  assert.deepEqual(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose ?? ''}`.trim()), ['192x192', '512x512', '512x512 maskable']);
});
