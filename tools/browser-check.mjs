// Browser check: open the game in headless Chrome, fail if the loading
// screen never goes away, the console reports errors, or (at 5x speed)
// nobody moves in and population stays at the starting 186. No dependencies:
// talks to Chrome over the DevTools protocol with Node's built-in WebSocket.
//
// Usage:
//   node tools/browser-check.mjs                 # serve this repo, check it
//   node tools/browser-check.mjs --url <url>     # check a deployed page
//   node tools/browser-check.mjs --shots <dir>   # also save desktop+mobile JPGs
//                                                # (same filenames every time,
//                                                # after running a full month
//                                                # at 5x: ~6 min, not for CI)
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

  const readStats = () => evaluate(`({
    version: document.getElementById('version')?.textContent,
    population: parseInt((document.getElementById('population-value')?.textContent || '').replace(/[^0-9]/g, ''), 10),
    budget: parseInt((document.getElementById('budget-value')?.textContent || '').replace(/[^0-9-]/g, ''), 10),
    date: document.getElementById('date-value')?.textContent,
    gameDay: window.__littleRome?.gameDay,
  })`);

  const viewports = [
    { name: 'desktop', width: 1280, height: 800, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ];
  let previousViewport = null;
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile,
    });
    if (shotsDir && vp.name === 'mobile') {
      // Same city as the desktop shot, just a narrower window: reloading
      // would restart at day 1 and lose the settled month. The camera
      // keeps its scroll on resize, so drag it back to centre the city,
      // the way a player would.
      await new Promise((r) => setTimeout(r, 800));
      let dragX = -(previousViewport.width - vp.width) / 2;
      let dragY = -(previousViewport.height - vp.height) / 2;
      while (Math.abs(dragX) > 1 || Math.abs(dragY) > 1) {
        const stepX = Math.max(-150, Math.min(150, dragX));
        const stepY = Math.max(-150, Math.min(150, dragY));
        const fromX = vp.width / 2 - stepX / 2;
        const fromY = vp.height / 2 - stepY / 2;
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fromX, y: fromY, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fromX + stepX, y: fromY + stepY, button: 'left' });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: fromX + stepX, y: fromY + stepY, button: 'left', clickCount: 1 });
        dragX -= stepX;
        dragY -= stepY;
        await new Promise((r) => setTimeout(r, 200));
      }
      await new Promise((r) => setTimeout(r, 500));
    } else {
      await send('Page.navigate', { url });
      await waitFor(
        () => evaluate(`!document.getElementById('loading') && !!document.querySelector('#game canvas')`),
        30000, `loading screen to clear (${vp.name})`,
      );
      await new Promise((r) => setTimeout(r, 1500));
    }
    const stats = await readStats();
    console.log(`${vp.name}: loaded, version=${stats.version}, population=${stats.population}, budget=${stats.budget}, date=${stats.date}`);

    if (vp.name === 'desktop') {
      // The game must actually move, not just load: at 5x an immigrant
      // should arrive and population should pass the starting 186.
      await evaluate(`(() => {
        const s = document.getElementById('speed');
        s.value = '5';
        s.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      const grown = await waitFor(async () => {
        const s = await readStats();
        return s.population > 186 ? s : null;
      }, 120000, 'population to exceed 186 at 5x');
      console.log(`desktop: 5x population ${stats.population} -> ${grown.population}`);

      if (shotsDir) {
        // Settlement screenshot: run a full month at 5x (~6 real minutes)
        // so budget and population have both really moved.
        const settled = await waitFor(async () => {
          const s = await readStats();
          return s.gameDay > 30 && s.population > 206 && s.budget !== stats.budget ? s : null;
        }, 480000, 'full month at 5x (gameDay > 30, population > 206, budget changed)');
        console.log(`desktop: settled month, population=${settled.population}, budget=${stats.budget} -> ${settled.budget}, date=${settled.date}`);
      }
    }

    if (shotsDir) {
      mkdirSync(shotsDir, { recursive: true });
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      writeFileSync(join(shotsDir, `${vp.name}.jpg`), Buffer.from(shot.result.data, 'base64'));
    }
    previousViewport = vp;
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
console.log('browser check OK: loading cleared, population grew past 186 at 5x, no console errors (desktop + mobile)');
