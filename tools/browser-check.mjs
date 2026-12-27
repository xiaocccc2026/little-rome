// Browser check: open the game in headless Chrome, fail if the loading
// screen never goes away, the console reports errors, or (at 5x speed)
// nobody moves in and population stays at the starting 60. No dependencies:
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

const { server, url: address } = opt('--url') ? { server: null, url: opt('--url') } : await serveRepo();
// With the smoothness readout on (#46): its numbers are printed, never judged.
const perfUrl = new URL(address);
perfUrl.searchParams.set('perf', '1');
const url = perfUrl.href;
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
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile,
    });
    if (shotsDir && vp.name === 'mobile') {
      // Same city as the desktop shot, just a narrower window: reloading
      // is not needed, because the game keeps the same spot in the middle
      // when the window changes size (#7).
      await new Promise((r) => setTimeout(r, 1500));
    } else {
      await send('Page.navigate', { url });
      await waitFor(
        () => evaluate(`!document.getElementById('loading') && !!document.querySelector('#game canvas')`),
        30000, `loading screen to clear (${vp.name})`,
      );
      // In through the opening screen, as a player goes (#94). Nothing may
      // happen in the town before that.
      const waiting = await readStats();
      // The story opening with a mouse resting on it (#198): the black
      // screen stays black and the veteran stays one person, not a tile
      // of little people. Then reload, which also leaves the story
      // begun, so the title must offer to continue it.
      if (vp.name === 'desktop'
        && await evaluate(`document.querySelector('[data-action="story"]') !== null`)) {
        await evaluate(`document.querySelector('[data-action="story"]').click()`);
        await waitFor(() => evaluate(`!document.querySelector('.story-black')?.hidden`),
          10000, 'story opening to show');
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 640, y: 400 });
        await new Promise((r) => setTimeout(r, 400));
        const opening = await evaluate(`getComputedStyle(document.querySelector('.story-black')).backgroundColor`);
        if (opening !== 'rgb(0, 0, 0)') throw new Error(`story opening washed out under the mouse: ${opening}`);
        await evaluate(`document.querySelector('.story-black').click()`);
        const veteran = await waitFor(() => evaluate(`(() => {
          const box = document.querySelector('.story-veteran');
          if (!box || box.hidden || box.disabled) return null;
          const r = box.getBoundingClientRect();
          return r.width > 0 && r.left > 0 && r.top > 0 && r.right < innerWidth && r.bottom < innerHeight
            ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
        })()`), 15000, 'the veteran to stand in view');
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: veteran.x, y: veteran.y });
        await new Promise((r) => setTimeout(r, 400));
        const size = await evaluate(`getComputedStyle(document.querySelector('.story-veteran')).backgroundSize`);
        if (!/px/.test(size)) throw new Error(`veteran tiled under the mouse: background-size ${size}`);
        console.log('desktop: story opening stays black under a resting mouse');
        await send('Page.navigate', { url });
        await waitFor(
          () => evaluate(`!document.getElementById('loading') && !!document.querySelector('#game canvas')`),
          30000, 'loading screen to clear after the story',
        );
        const storyButton = await evaluate(
          `document.querySelector('[data-action="story"]')?.textContent ?? ''`);
        if (!/continue|繼續|続き/i.test(storyButton)) {
          throw new Error(`title does not offer to continue the story: "${storyButton}"`);
        }
      }
      if (await evaluate(`document.getElementById('title-screen')?.hidden === false`)) {
        await new Promise((r) => setTimeout(r, 3000));
        if ((await readStats()).gameDay !== waiting.gameDay) throw new Error('the city went on behind the opening screen');
        await evaluate(`document.querySelector('[data-action="continue"], [data-action="free"]').click()`);
        await waitFor(() => evaluate(`document.getElementById('title-screen').hidden`), 5000, `opening screen to close (${vp.name})`);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    const stats = await readStats();
    console.log(`${vp.name}: loaded, version=${stats.version}, population=${stats.population}, budget=${stats.budget}, date=${stats.date}`);

    if (vp.name === 'desktop') {
      // The game must actually move, not just load: at 5x an immigrant
      // should arrive and population should pass the starting 60.
      await evaluate(`(() => {
        const s = document.getElementById('speed');
        s.value = '5';
        s.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      const grown = await waitFor(async () => {
        const s = await readStats();
        return s.population > 60 ? s : null;
      }, 120000, 'population to exceed 60 at 5x');
      console.log(`desktop: 5x population ${stats.population} -> ${grown.population}`);

      // Every sheet takes the focus, and Escape closes it and gives the
      // focus back (#109).
      await send('Emulation.setFocusEmulationEnabled', { enabled: true });
      for (const [button, sheet] of [
        ['settings', 'settings-sheet'], ['trade', 'trade-sheet'], ['ratings', 'rating-sheet'],
        ['album', 'album-sheet'], ['codex', 'codex-sheet'], ['places', 'places-sheet']
      ]) {
        await evaluate(`document.getElementById('${button}').click()`);
        await waitFor(() => evaluate(`(() => {
          const sheet = document.getElementById('${sheet}');
          return !sheet.hidden && sheet.contains(document.activeElement);
        })()`), 20000, `${sheet} to open and take the focus`);
        for (const type of ['keyDown', 'keyUp']) {
          await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        }
        await waitFor(() => evaluate(`document.getElementById('${sheet}').hidden && document.activeElement !== document.body`),
          5000, `Escape to close ${sheet} and give the focus back`);
      }
      console.log('desktop: Escape closes every sheet');

      if (shotsDir) {
        // Settlement screenshot: run a full month at 5x (~6 real minutes)
        // so budget and population have both really moved.
        const settled = await waitFor(async () => {
          const s = await readStats();
          return s.gameDay > 30 && s.population > 80 && s.budget !== stats.budget ? s : null;
        }, 480000, 'full month at 5x (gameDay > 30, population > 80, budget changed)');
        console.log(`desktop: settled month, population=${settled.population}, budget=${stats.budget} -> ${settled.budget}, date=${settled.date}`);
      }
    }

    // The desktop run ends with a stretch at 5x; give the phone a few seconds.
    if (vp.name === 'mobile') await new Promise((r) => setTimeout(r, 3000));
    const readout = await evaluate(`document.getElementById('perf-readout')?.textContent`);
    console.log(`${vp.name}: ${readout?.replace(/\s*\n\s*/g, ' | ') ?? 'no smoothness readout on this page'}`);

    if (shotsDir) {
      // Keep the readout out of the pictures.
      await evaluate(`document.getElementById('perf-readout')?.remove()`);
      mkdirSync(shotsDir, { recursive: true });
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      writeFileSync(join(shotsDir, `${vp.name}.jpg`), Buffer.from(shot.result.data, 'base64'));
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
console.log('browser check OK: loading cleared, population grew past 60 at 5x, no console errors (desktop + mobile)');

// Installed, offline, updated and cleaned up (#77): this repo only, and
// not when the run is for pictures.
if (!opt('--url') && !shotsDir) await import('./offline-check.mjs');
