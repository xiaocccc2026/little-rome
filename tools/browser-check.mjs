// Browser check: open the game in headless Chrome, fail if the loading
// screen never goes away or the console reports errors. No dependencies:
// talks to Chrome over the DevTools protocol with Node's built-in WebSocket.
//
// Usage:
//   node tools/browser-check.mjs                 # serve this repo, check it
//   node tools/browser-check.mjs --url <url>     # check a deployed page
//   node tools/browser-check.mjs --shots <dir>   # also save desktop+mobile PNGs
//
// Chrome binary: $CHROME_BIN, else google-chrome / chromium on PATH.

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const shotsDir = opt('--shots');
const root = fileURLToPath(new URL('..', import.meta.url));

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

function serveRepo() {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const file = join(root, path === '/' ? 'index.html' : path);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

function findChrome() {
  const candidates = [process.env.CHROME_BIN, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const c of candidates) {
    if (spawnSync(c, ['--version'], { stdio: 'ignore' }).status === 0) return c;
  }
  throw new Error(`no Chrome found (tried ${candidates.join(', ')}); set CHROME_BIN`);
}

async function waitFor(fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

const { server, url } = opt('--url') ? { server: null, url: opt('--url') } : await serveRepo();
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'lr-chrome-'));
const chrome = spawn(findChrome(), [
  '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

const errors = [];
let ws;
try {
  const targets = await waitFor(async () => {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      return list.find((t) => t.type === 'page') || null;
    } catch { return null; }
  }, 15000, 'Chrome DevTools endpoint');

  ws = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(`exception: ${msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text}`);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error'
      && !/favicon/.test(msg.params.entry.url || '')) {
      errors.push(`log: ${msg.params.entry.text} (${msg.params.entry.url || ''})`);
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const msgId = ++id;
    pending.set(msgId, resolve);
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    return r.result?.result?.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  const viewports = [
    { name: 'desktop', width: 1280, height: 800, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ];
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile,
    });
    await send('Page.navigate', { url });
    await waitFor(
      () => evaluate(`!document.getElementById('loading') && !!document.querySelector('#game canvas')`),
      30000, `loading screen to clear (${vp.name})`,
    );
    await new Promise((r) => setTimeout(r, 1500));
    const version = await evaluate(`document.getElementById('version')?.textContent`);
    const population = await evaluate(`document.getElementById('population-value')?.textContent`);
    console.log(`${vp.name}: loaded, version=${version}, population=${population}`);
    if (shotsDir) {
      mkdirSync(shotsDir, { recursive: true });
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(shotsDir, `${vp.name}.png`), Buffer.from(shot.result.data, 'base64'));
    }
  }
} catch (err) {
  if (errors.length) console.error(`console errors seen:\n${[...new Set(errors)].join('\n')}`);
  throw err;
} finally {
  ws?.close();
  chrome.kill();
  server?.close();
}

if (errors.length) {
  console.error(`browser check FAILED:\n${[...new Set(errors)].join('\n')}`);
  process.exit(1);
}
console.log('browser check OK: loading cleared, no console errors (desktop + mobile)');
