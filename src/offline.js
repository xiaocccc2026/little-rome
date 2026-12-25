// Installing the game, playing without a network and hearing about a new
// version (#77). The keeping itself is in sw.js. Nothing here may stop the
// game: a browser without these abilities plays exactly as before.

export const versionIn = (html) => /src\/main\.js\?v=([\d.]+)"/.exec(html)?.[1] ?? null;

export function isNewer(version, than) {
  const [a, b] = [version, than].map((text) => String(text ?? '').split('.').map(Number));
  for (let i = 0; i < 3; i += 1) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

// An iPad calls itself a Mac, but no Mac has a touch screen.
export const isApple = ({ userAgent = '', maxTouchPoints = 0 }) => /iPhone|iPad|iPod/.test(userAgent)
  || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

export async function keepForOffline({ version, page = window }) {
  const { navigator, location } = page;
  if (!navigator.serviceWorker || new URL(location.href).searchParams.get('sw') === 'off') return false;
  try {
    // The version in the address makes every release a new worker; asking
    // past the browser's cache lets a repaired sw.js arrive at once.
    await navigator.serviceWorker.register(`sw.js?v=${version}`, { updateViaCache: 'none' });
    return true;
  } catch (error) {
    console.info('The game will need a network:', error.message);
    return false;
  }
}

const EVERY = 30 * 60 * 1000;
const AT_MOST_EVERY = 60 * 1000;
// Looks at the site now and then, and when the player comes back to the
// game. `onNew` is told once; the page never reloads by itself.
export function watchForUpdate({ version, onNew, page = window, now = Date.now }) {
  let last = -Infinity;
  let told = false;
  const look = async () => {
    if (told || now() - last < AT_MOST_EVERY) return;
    last = now();
    try {
      const response = await page.fetch('./', { cache: 'no-cache' });
      const found = response.ok ? versionIn(await response.text()) : null;
      if (told || !isNewer(found, version)) return;
      told = true;
      onNew(found);
    } catch { last = -Infinity; /* no network: ask again as soon as it is back */ }
  };
  page.document.addEventListener('visibilitychange', () => {
    if (page.document.visibilityState === 'visible') look();
  });
  page.addEventListener('online', look);
  page.setInterval(look, EVERY);
  return look;
}

// The install button. Android and desktop browsers hand over a prompt; an
// iPhone has none, so the button shows the two steps instead.
export function offerInstall({ button, steps, onInstalled, page = window }) {
  const installed = page.matchMedia('(display-mode: standalone)').matches || page.navigator.standalone === true;
  if (installed) return;
  let prompt = null;
  page.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // the button asks, not the browser
    prompt = event;
    button.hidden = false;
  });
  page.addEventListener('appinstalled', () => {
    button.hidden = true;
    steps.hidden = true;
    onInstalled();
  });
  if (isApple(page.navigator)) button.hidden = false;
  button.addEventListener('click', async () => {
    if (!prompt) {
      steps.hidden = !steps.hidden;
      return;
    }
    const asked = prompt;
    prompt = null; // a prompt works once; the browser sends another
    button.hidden = true;
    try { await asked.prompt(); } catch (error) { console.info('Could not ask to install:', error.message); }
  });
}
