// Offline check (#77) in a real Chrome: open version A, cut the network and
// open it again, put version B on the site, take it, and clean up with
// ?sw=off. The save must come along all the way. No dependencies.
//
// Usage: node tools/offline-check.mjs [--mobile] [--shots <dir>]
// Chrome binary: $CHROME_BIN, else google-chrome / chromium on PATH.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const index = readFileSync(join(root, 'index.html'), 'utf8');
const A = index.match(/src\/main\.js\?v=([\d.]+)"/)[1];
const B = '99.0.0';
const PHASER = index.match(/src="(https:[^"]+phaser[^"]+)"/)[1];
const CHANGED = 'assets/buildings/tree.png'; // B's picture under the same name
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (ok, words) => { if (!ok) throw new Error(`FAILED: ${words}`); console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)} s ok: ${words}`); };
const started = Date.now();

// The site, in either version and with the network on or off. Phaser is
// served here as well, so "off" really means off. Under a sub-address, as
// on GitHub Pages, and with the same ten minutes of browser cache.
const phaser = Buffer.from(await (await fetch(PHASER)).arrayBuffer());
let version = A;
let online = true;
const server = createServer((req, res) => {
  if (!online) { req.socket.destroy(); return; }
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const headers = { 'cache-control': 'max-age=600', 'access-control-allow-origin': '*' };
  if (path.startsWith('/phaser@')) { res.writeHead(200, { ...headers, 'content-type': TYPES['.js'] }).end(phaser); return; }
  const name = path === '/little-rome/' ? 'index.html' : path.replace('/little-rome/', '');
  const file = normalize(join(root, version === B && name === CHANGED ? 'assets/buildings/temple.png' : name));
  if (!path.startsWith('/little-rome/') || !file.startsWith(normalize(root)) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  let body = readFileSync(file);
  if (name === 'index.html') body = String(body).replace(PHASER, `http://127.0.0.1:${server.address().port}/phaser@3/phaser.min.js`);
  if (version === B && ['.html', '.js'].includes(extname(file))) body = String(body).replaceAll(A, B);
  res.writeHead(200, { ...headers, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
});
await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
const home = `http://127.0.0.1:${server.address().port}/little-rome/`;

const binary = [process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']
  .find((name) => name && (existsSync(name) || spawnSync(name, ['--version'], { stdio: 'ignore' }).status === 0));
if (!binary) throw new Error('no Chrome found; set CHROME_BIN');
const profile = mkdtempSync(join(tmpdir(), 'lr-offline-'));
const chrome = spawn(binary, ['--headless=new', '--no-sandbox', '--remote-debugging-pipe', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${profile}`, 'about:blank'],
{ stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const errors = [];
const waiting = new Map();
let session;
let count = 0;
let rest = Buffer.alloc(0);
chrome.stdio[4].on('data', (chunk) => {
  rest = Buffer.concat([rest, chunk]);
  for (let end = rest.indexOf(0); end >= 0; end = rest.indexOf(0)) {
    const message = JSON.parse(rest.subarray(0, end));
    rest = rest.subarray(end + 1);
    waiting.get(message.id)?.(message.result ?? {});
    waiting.delete(message.id);
    if (message.method === 'Runtime.exceptionThrown') {
      const { exceptionDetails: { exception, text } } = message.params;
      errors.push(exception?.description ?? text);
    }
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  count += 1;
  waiting.set(count, resolve);
  chrome.stdio[3].write(`${JSON.stringify({ id: count, method, params, ...(session && { sessionId: session }) })}\0`);
});
const ask = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
const until = async (expression, words, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) {
    const value = await ask(expression).catch(() => null);
    if (value) return value;
  }
  throw new Error(`FAILED: timed out waiting for ${words}`);
};
const RUNNING = `!document.getElementById('loading') && !!document.querySelector('#game canvas') && document.getElementById('version').textContent`;
// Painting without a graphics card would take every bit of the machine.
const stopPainting = () => ask('void (window.requestAnimationFrame = () => 0)');
// Past the opening screen (#94), as a player goes.
const goIn = async () => {
  if (!await ask(`document.getElementById('title-screen')?.hidden === false`)) return;
  await ask(`document.querySelector('[data-action="continue"], [data-action="free"]').click()`);
  await until(`document.getElementById('title-screen').hidden`, 'the opening screen to close');
};
const open = async (query = '') => {
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: home + query });
  const opened = await until(RUNNING, 'the game to open');
  await goIn();
  await stopPainting();
  return opened;
};
const boxes = `caches.keys().then((names) => names.filter((name) => name.startsWith('little-rome-')).join())`;
const kept = (which) => until(`(async () => (await ${boxes}) === 'little-rome-${which}' && !!navigator.serviceWorker.controller)()`, `version ${which} to be kept`);
const sizeOf = (path) => ask(`fetch('${path}').then((r) => r.arrayBuffer()).then((b) => b.byteLength)`);
const size = (path) => statSync(join(root, path)).size;
const shot = async (name) => {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync(join(shots, `offline-${name}-${mobile ? 'mobile' : 'desktop'}.jpg`), Buffer.from(data, 'base64'));
};

try {
  let page;
  while (!page) page = (await send('Target.getTargets')).targetInfos?.find(({ type }) => type === 'page') ?? await sleep(100);
  session = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', mobile
    ? { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
    : { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  check(await open() === `v${A}`, `version A (${A}) opens`);
  await kept(A);
  // A sum nobody has by accident, saved the way a player saves.
  const save = (sum) => ask(`(__littleRome.paused = true, __littleRome.denarii = ${sum}, document.getElementById('save').click())`)
    .then(() => sleep(500));
  await save(4321);

  online = false;
  check(await open() === `v${A}`, 'no network: the game opens again');
  check(await ask('__littleRome.denarii') === 4321, 'no network: the city is still there');
  await save(5432);
  check(await open() === `v${A}` && await ask('__littleRome.denarii') === 5432, 'no network: a new save is kept too');
  await shot('no-network');

  online = true;
  version = B;
  await ask(`dispatchEvent(new Event('online'))`);
  if (!await until(`!document.getElementById('update').hidden`, 'the notice', 5000).catch(() => false)) {
    throw new Error('FAILED: no word about the new version');
  }
  check(await ask(`document.getElementById('version').textContent`) === `v${A}`, 'the new version waits for the player');
  await shot('update');
  await ask(`(__littleRome.denarii = 6543, document.getElementById('update').click())`);
  await until(`document.getElementById('version')?.textContent === 'v${B}' && ${RUNNING}`, 'version B');
  await stopPainting();
  check(await ask('__littleRome.denarii') === 6543, 'version B opens at a press, with the city saved just before');
  check(await sizeOf(`${CHANGED}?v=${B}`) === size('assets/buildings/temple.png'), "version B has version B's pictures");
  await kept(B);
  online = false;
  check(await open() === `v${B}`, 'no network: now version B opens, and A is gone');
  check(await sizeOf(`${CHANGED}?v=${B}`) === size('assets/buildings/temple.png'), "no network: still version B's pictures");

  // Without a press: the next opening is always the newest.
  online = true;
  version = A;
  check(await open() === `v${A}`, 'opened again, the game is what the site has');

  await open('?sw=off');
  await until(`(async () => (await ${boxes}) === '' && (await navigator.serviceWorker.getRegistrations()).length === 0)()`, '?sw=off to clean up');
  check(await ask('__littleRome.denarii') === 6543, '?sw=off removes the copy and leaves the city');
  check(errors.length === 0, `no errors ${errors.join('\n')}`);
  console.log(`offline check OK in ${((Date.now() - started) / 1000).toFixed(1)} s`);
} finally {
  chrome.kill();
  server.close();
  server.closeAllConnections?.();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows lets go later */ }
}
process.exit(0);
