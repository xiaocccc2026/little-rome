// Play without a network (#77). The page registers this file as
// sw.js?v=<version>; everything below belongs to that one version.
//
// Never stuck on an old version:
// - The page itself always asks the network first. Only a network that
//   fails or stays silent for three seconds gets the kept page.
// - Every other file has the version in its address. Files of another
//   version are not touched here and go to the network.
// - A version is kept whole or not at all: the page kept, its scripts and
//   its pictures always belong together. Nothing is added later.
// - Opening the game with ?sw=off removes all of this (index.html).
// Saves live in IndexedDB and are never touched here.
const VERSION = new URL(self.location).searchParams.get('v');
const PREFIX = 'little-rome-';
const CACHE = `${PREFIX}${VERSION}`;
const HOME = new URL('./', self.location).href;
const PATIENCE = 3000;

// Every picture the game may ask for. Written by tools/offline-list.mjs;
// tests/offline.test.js fails when it does not match assets/.
const PICTURES = [
  'assets/atlas/atlas.png',
  'assets/buildings/aqueduct-corner-en-dry.png',
  'assets/buildings/aqueduct-corner-en.png',
  'assets/buildings/aqueduct-corner-es-dry.png',
  'assets/buildings/aqueduct-corner-es.png',
  'assets/buildings/aqueduct-corner-wn-dry.png',
  'assets/buildings/aqueduct-corner-wn.png',
  'assets/buildings/aqueduct-corner-ws-dry.png',
  'assets/buildings/aqueduct-corner-ws.png',
  'assets/buildings/aqueduct-source.png',
  'assets/buildings/aqueduct-x-dry.png',
  'assets/buildings/aqueduct-x-end-dry.png',
  'assets/buildings/aqueduct-x-end.png',
  'assets/buildings/aqueduct-x-site-1.png',
  'assets/buildings/aqueduct-x-site-2.png',
  'assets/buildings/aqueduct-x-site-3.png',
  'assets/buildings/aqueduct-x-wall-dry.png',
  'assets/buildings/aqueduct-x-wall.png',
  'assets/buildings/aqueduct-x.png',
  'assets/buildings/aqueduct-y-dry.png',
  'assets/buildings/aqueduct-y-end-dry.png',
  'assets/buildings/aqueduct-y-end.png',
  'assets/buildings/aqueduct-y-site-1.png',
  'assets/buildings/aqueduct-y-site-2.png',
  'assets/buildings/aqueduct-y-site-3.png',
  'assets/buildings/aqueduct-y-wall-dry.png',
  'assets/buildings/aqueduct-y-wall.png',
  'assets/buildings/aqueduct-y.png',
  'assets/buildings/arch-site-1.png',
  'assets/buildings/arch-site-2.png',
  'assets/buildings/arch-site-3.png',
  'assets/buildings/arch.png',
  'assets/buildings/arena-damaged.png',
  'assets/buildings/arena-festival.png',
  'assets/buildings/arena-site-1.png',
  'assets/buildings/arena-site-2.png',
  'assets/buildings/arena-site-3.png',
  'assets/buildings/arena.png',
  'assets/buildings/bandit-boat.png',
  'assets/buildings/bathhouse-damaged.png',
  'assets/buildings/bathhouse.png',
  'assets/buildings/circus-east.png',
  'assets/buildings/circus-festival-east.png',
  'assets/buildings/circus-festival-west.png',
  'assets/buildings/circus-festival.png',
  'assets/buildings/circus-site-1-east.png',
  'assets/buildings/circus-site-1-west.png',
  'assets/buildings/circus-site-1.png',
  'assets/buildings/circus-site-2-east.png',
  'assets/buildings/circus-site-2-west.png',
  'assets/buildings/circus-site-2.png',
  'assets/buildings/circus-site-3-east.png',
  'assets/buildings/circus-site-3-west.png',
  'assets/buildings/circus-site-3.png',
  'assets/buildings/circus-west.png',
  'assets/buildings/circus.png',
  'assets/buildings/clay-pit.png',
  'assets/buildings/clinic-damaged.png',
  'assets/buildings/clinic.png',
  'assets/buildings/cypress.png',
  'assets/buildings/dock.png',
  'assets/buildings/farm-olive.png',
  'assets/buildings/farm-vegetable.png',
  'assets/buildings/farm-vineyard.png',
  'assets/buildings/farm-wheat.png',
  'assets/buildings/festival-ceres.png',
  'assets/buildings/festival-floralia.png',
  'assets/buildings/festival-ludi.png',
  'assets/buildings/festival-saturnalia.png',
  'assets/buildings/festival-vestalia.png',
  'assets/buildings/fountain-dry.png',
  'assets/buildings/goods-firewood-1.png',
  'assets/buildings/goods-firewood-2.png',
  'assets/buildings/goods-firewood-3.png',
  'assets/buildings/goods-jars-1.png',
  'assets/buildings/goods-jars-2.png',
  'assets/buildings/goods-jars-3.png',
  'assets/buildings/goods-marble-1.png',
  'assets/buildings/goods-marble-2.png',
  'assets/buildings/goods-marble-3.png',
  'assets/buildings/goods-oil-1.png',
  'assets/buildings/goods-oil-2.png',
  'assets/buildings/goods-oil-3.png',
  'assets/buildings/goods-sacks-1.png',
  'assets/buildings/goods-sacks-2.png',
  'assets/buildings/goods-sacks-3.png',
  'assets/buildings/goods-wine-1.png',
  'assets/buildings/goods-wine-2.png',
  'assets/buildings/goods-wine-3.png',
  'assets/buildings/granary.png',
  'assets/buildings/house-0-damaged.png',
  'assets/buildings/house-0.png',
  'assets/buildings/house-1-damaged.png',
  'assets/buildings/house-1.png',
  'assets/buildings/house-2-damaged.png',
  'assets/buildings/house-2.png',
  'assets/buildings/house-2b-damaged.png',
  'assets/buildings/house-2b.png',
  'assets/buildings/house-2c-damaged.png',
  'assets/buildings/house-2c.png',
  'assets/buildings/house-3-damaged.png',
  'assets/buildings/house-3.png',
  'assets/buildings/house-3b-damaged.png',
  'assets/buildings/house-3b.png',
  'assets/buildings/house-3c-damaged.png',
  'assets/buildings/house-3c.png',
  'assets/buildings/house-4-damaged.png',
  'assets/buildings/house-4.png',
  'assets/buildings/house-4b-damaged.png',
  'assets/buildings/house-4b.png',
  'assets/buildings/house-4c-damaged.png',
  'assets/buildings/house-4c.png',
  'assets/buildings/house-5-damaged.png',
  'assets/buildings/house-5.png',
  'assets/buildings/house-5b-damaged.png',
  'assets/buildings/house-5b.png',
  'assets/buildings/house-5c-damaged.png',
  'assets/buildings/house-5c.png',
  'assets/buildings/house-6-damaged.png',
  'assets/buildings/house-6.png',
  'assets/buildings/house-6b-damaged.png',
  'assets/buildings/house-6b.png',
  'assets/buildings/house-6c-damaged.png',
  'assets/buildings/house-6c.png',
  'assets/buildings/house-7-damaged.png',
  'assets/buildings/house-7.png',
  'assets/buildings/house-7b-damaged.png',
  'assets/buildings/house-7b.png',
  'assets/buildings/house-7c-damaged.png',
  'assets/buildings/house-7c.png',
  'assets/buildings/library-damaged.png',
  'assets/buildings/library.png',
  'assets/buildings/lighthouse-site-1.png',
  'assets/buildings/lighthouse-site-2.png',
  'assets/buildings/lighthouse-site-3.png',
  'assets/buildings/lighthouse.png',
  'assets/buildings/mark-no.png',
  'assets/buildings/mark-ok.png',
  'assets/buildings/mark-range.png',
  'assets/buildings/market-damaged.png',
  'assets/buildings/market-site-1.png',
  'assets/buildings/market-site-2.png',
  'assets/buildings/market.png',
  'assets/buildings/merchant-in-empty.png',
  'assets/buildings/merchant-in-full.png',
  'assets/buildings/merchant-out-empty.png',
  'assets/buildings/merchant-out-full.png',
  'assets/buildings/prefecture.png',
  'assets/buildings/rubble-1.png',
  'assets/buildings/rubble-2.png',
  'assets/buildings/rubble-2x2.png',
  'assets/buildings/school-damaged.png',
  'assets/buildings/school.png',
  'assets/buildings/ship.png',
  'assets/buildings/site-1x1-1.png',
  'assets/buildings/site-1x1-2.png',
  'assets/buildings/site-4x4-1.png',
  'assets/buildings/site-4x4-2.png',
  'assets/buildings/small-temple-damaged.png',
  'assets/buildings/small-temple.png',
  'assets/buildings/statue-poet.png',
  'assets/buildings/temple.png',
  'assets/buildings/theater.png',
  'assets/buildings/tree.png',
  'assets/buildings/villa-b.png',
  'assets/buildings/villa-site.png',
  'assets/buildings/villa.png',
  'assets/buildings/wall-gate-x.png',
  'assets/buildings/wall-gate-y.png',
  'assets/buildings/wall-new-gate-site-y.png',
  'assets/buildings/wall-new-site-x-1.png',
  'assets/buildings/wall-new-site-x-2.png',
  'assets/buildings/wall-new-site-y-1.png',
  'assets/buildings/wall-new-site-y-2.png',
  'assets/buildings/wall-new-tower-site.png',
  'assets/buildings/wall-tower.png',
  'assets/buildings/wall-x.png',
  'assets/buildings/wall-y.png',
  'assets/buildings/warehouse-1.png',
  'assets/buildings/warehouse-2.png',
  'assets/buildings/warehouse-3.png',
  'assets/buildings/well.png',
  'assets/buildings/workshop-oil-damaged.png',
  'assets/buildings/workshop-oil.png',
  'assets/buildings/workshop-pottery.png',
  'assets/buildings/workshop-wine-damaged.png',
  'assets/buildings/workshop-wine.png',
  'assets/critters/cat-black.png',
  'assets/critters/cat-grey.png',
  'assets/critters/cat-orange.png',
  'assets/critters/crier.png',
  'assets/critters/dog.png',
  'assets/critters/drake.png',
  'assets/critters/duck.png',
  'assets/critters/fisher.png',
  'assets/critters/garland.png',
  'assets/critters/glint.png',
  'assets/critters/hearth.png',
  'assets/critters/hoop.png',
  'assets/critters/lamp.png',
  'assets/critters/pigeon.png',
  'assets/critters/plants.png',
  'assets/critters/sheep.png',
  'assets/critters/wake.png',
  'assets/critters/wares.png',
  'assets/decor/bench-x-winter.png',
  'assets/decor/bench-x.png',
  'assets/decor/bench-y-winter.png',
  'assets/decor/bench-y.png',
  'assets/decor/flowers-autumn.png',
  'assets/decor/flowers-spring.png',
  'assets/decor/flowers-summer.png',
  'assets/decor/flowers-winter.png',
  'assets/decor/paving.png',
  'assets/effects/fire-big.png',
  'assets/effects/fire-small.png',
  'assets/effects/fountain.png',
  'assets/effects/lighthouse-fire.png',
  'assets/effects/lighthouse-halo.png',
  'assets/effects/smoke.png',
  'assets/people/architect.png',
  'assets/people/builder.png',
  'assets/people/cart-amphora.png',
  'assets/people/cart-clay.png',
  'assets/people/cart-empty.png',
  'assets/people/cart-grain.png',
  'assets/people/cart-grapes.png',
  'assets/people/cart-marble.png',
  'assets/people/cart-oil.png',
  'assets/people/cart-olives.png',
  'assets/people/cart-wine.png',
  'assets/people/child-green.png',
  'assets/people/child-orange.png',
  'assets/people/elder-man.png',
  'assets/people/elder-woman.png',
  'assets/people/engineer.png',
  'assets/people/immigrant.png',
  'assets/people/man-blue.png',
  'assets/people/man-red.png',
  'assets/people/man-white.png',
  'assets/people/man-yellow.png',
  'assets/people/poet.png',
  'assets/people/prefect.png',
  'assets/people/recruiter.png',
  'assets/people/soldier.png',
  'assets/people/trader.png',
  'assets/people/veteran.png',
  'assets/people/woman-teal.png',
  'assets/people/woman-violet.png',
  'assets/people/woman-white.png',
  'assets/pixel/bank-corner-10.png',
  'assets/pixel/bank-corner-128.png',
  'assets/pixel/bank-corner-16.png',
  'assets/pixel/bank-corner-32.png',
  'assets/pixel/bank-corner-5.png',
  'assets/pixel/bank-corner-6.png',
  'assets/pixel/bank-corner-64.png',
  'assets/pixel/bank-corner-9.png',
  'assets/pixel/bank-north-0.png',
  'assets/pixel/bank-north-1.png',
  'assets/pixel/bank-south-0.png',
  'assets/pixel/bank-south-1.png',
  'assets/pixel/bridge.png',
  'assets/pixel/grass-0.png',
  'assets/pixel/grass-1.png',
  'assets/pixel/grass-2.png',
  'assets/pixel/grass-3.png',
  'assets/pixel/grass-4.png',
  'assets/pixel/grass-5.png',
  'assets/pixel/grass-6.png',
  'assets/pixel/grass-7.png',
  'assets/pixel/road-0.png',
  'assets/pixel/road-1.png',
  'assets/pixel/road-10.png',
  'assets/pixel/road-11.png',
  'assets/pixel/road-12.png',
  'assets/pixel/road-13.png',
  'assets/pixel/road-14.png',
  'assets/pixel/road-15.png',
  'assets/pixel/road-2.png',
  'assets/pixel/road-3.png',
  'assets/pixel/road-4.png',
  'assets/pixel/road-5.png',
  'assets/pixel/road-6.png',
  'assets/pixel/road-7.png',
  'assets/pixel/road-8.png',
  'assets/pixel/road-9.png',
  'assets/pixel/water-0.png',
  'assets/pixel/water-1.png',
  'assets/pixel/water-2.png',
  'assets/pixel/water-corner-10.png',
  'assets/pixel/water-corner-128.png',
  'assets/pixel/water-corner-16.png',
  'assets/pixel/water-corner-32.png',
  'assets/pixel/water-corner-5.png',
  'assets/pixel/water-corner-6.png',
  'assets/pixel/water-corner-64.png',
  'assets/pixel/water-corner-9.png',
  'assets/pixel/water-north-0.png',
  'assets/pixel/water-north-1.png',
  'assets/pixel/water-south-0.png',
  'assets/pixel/water-south-1.png',
  'assets/sky/lit-house-0.png',
  'assets/sky/lit-house-1.png',
  'assets/sky/lit-house-2.png',
  'assets/sky/lit-house-2b.png',
  'assets/sky/lit-house-2c.png',
  'assets/sky/lit-house-3.png',
  'assets/sky/lit-house-3b.png',
  'assets/sky/lit-house-3c.png',
  'assets/sky/lit-house-4.png',
  'assets/sky/lit-house-4b.png',
  'assets/sky/lit-house-4c.png',
  'assets/sky/lit-house-5.png',
  'assets/sky/lit-house-5b.png',
  'assets/sky/lit-house-5c.png',
  'assets/sky/lit-house-6.png',
  'assets/sky/lit-house-6b.png',
  'assets/sky/lit-house-6c.png',
  'assets/sky/lit-house-7.png',
  'assets/sky/lit-house-7b.png',
  'assets/sky/lit-house-7c.png',
  'assets/sky/lit-lighthouse.png',
  'assets/sky/lit-villa-b.png',
  'assets/sky/lit-villa-site.png',
  'assets/sky/lit-villa.png',
  'assets/sky/rain.png',
  'assets/sky/snow-big.png',
  'assets/sky/snow.png',
  'assets/sky/splash.png',
  'assets/sky/torch-light.png',
  'assets/sky/torch.png',
  'assets/ui/badge-locked.png',
  'assets/ui/badge-won.png',
  'assets/ui/emblem-arch.png',
  'assets/ui/emblem-arena.png',
  'assets/ui/emblem-bath.png',
  'assets/ui/emblem-bread.png',
  'assets/ui/emblem-circus.png',
  'assets/ui/emblem-coins.png',
  'assets/ui/emblem-drought.png',
  'assets/ui/emblem-festival.png',
  'assets/ui/emblem-house.png',
  'assets/ui/emblem-lighthouse.png',
  'assets/ui/emblem-mask.png',
  'assets/ui/emblem-nofire.png',
  'assets/ui/emblem-people.png',
  'assets/ui/emblem-poor.png',
  'assets/ui/emblem-road.png',
  'assets/ui/emblem-school.png',
  'assets/ui/emblem-senate.png',
  'assets/ui/emblem-star.png',
  'assets/ui/emblem-trade.png',
  'assets/ui/emblem-villa.png',
  'assets/ui/emblem-well.png',
  'assets/ui/icon-album.png',
  'assets/ui/icon-faith.png',
  'assets/ui/icon-health.png',
  'assets/ui/icon-news.png',
  'assets/ui/icon-safety.png',
  'assets/ui/icon-settings.png',
  'assets/ui/icon-wealth.png',
  'assets/ui/opening-drought.png',
  'assets/ui/opening-frontier.png',
  'assets/ui/opening-poor.png',
  'assets/ui/opening-port.png',
  'assets/ui/opening-road.png',
  'assets/ui/portrait-architect-unknown.png',
  'assets/ui/portrait-architect.png',
  'assets/ui/portrait-engineer-unknown.png',
  'assets/ui/portrait-engineer.png',
  'assets/ui/portrait-poet-unknown.png',
  'assets/ui/portrait-poet.png',
  'assets/ui/portrait-trader-unknown.png',
  'assets/ui/portrait-trader.png',
  'assets/ui/portrait-veteran-unknown.png',
  'assets/ui/portrait-veteran.png',
  'assets/ui/postcard-tall.png',
  'assets/ui/postcard-wide.png',
  'assets/ui/postmark.png',
  'assets/ui/title-city.png',
  'assets/ui/title-lights.png',
  'assets/ui/title-logo.png',
  'assets/winter/bathhouse-winter.png',
  'assets/winter/circus-east-winter.png',
  'assets/winter/circus-west-winter.png',
  'assets/winter/clinic-winter.png',
  'assets/winter/farm-olive-winter.png',
  'assets/winter/farm-vegetable-winter.png',
  'assets/winter/farm-vineyard-winter.png',
  'assets/winter/farm-wheat-winter.png',
  'assets/winter/granary-winter.png',
  'assets/winter/house-0-winter.png',
  'assets/winter/house-1-winter.png',
  'assets/winter/house-2-winter.png',
  'assets/winter/house-2b-winter.png',
  'assets/winter/house-2c-winter.png',
  'assets/winter/house-3-winter.png',
  'assets/winter/house-3b-winter.png',
  'assets/winter/house-3c-winter.png',
  'assets/winter/house-4-winter.png',
  'assets/winter/house-4b-winter.png',
  'assets/winter/house-4c-winter.png',
  'assets/winter/house-5-winter.png',
  'assets/winter/house-5b-winter.png',
  'assets/winter/house-5c-winter.png',
  'assets/winter/house-6-winter.png',
  'assets/winter/house-6b-winter.png',
  'assets/winter/house-6c-winter.png',
  'assets/winter/house-7-winter.png',
  'assets/winter/house-7b-winter.png',
  'assets/winter/house-7c-winter.png',
  'assets/winter/library-winter.png',
  'assets/winter/lighthouse-winter.png',
  'assets/winter/market-winter.png',
  'assets/winter/school-winter.png',
  'assets/winter/small-temple-winter.png',
  'assets/winter/temple-winter.png',
  'assets/winter/theater-winter.png',
  'assets/winter/villa-b-winter.png',
  'assets/winter/villa-site-winter.png',
  'assets/winter/villa-winter.png',
  'assets/winter/warehouse-1-winter.png',
  'assets/winter/warehouse-2-winter.png',
  'assets/winter/warehouse-3-winter.png',
  'assets/winter/well-winter.png',
  'assets/winter/workshop-oil-winter.png',
  'assets/winter/workshop-pottery-winter.png',
  'assets/winter/workshop-wine-winter.png'
];

// The scripts come from the page: its import map names them all (#77).
const scriptsIn = (html) => [...new Set(
  [...html.matchAll(/"(?:\.\/)?(src\/[\w-]+\.js\?v=[\d.]+)"/g)].map(([, path]) => path))];
// Phaser is in the project now (#202): the page names its local file.
const phaserIn = (html) => html.match(/src="(vendor\/phaser[^"]*\.js\?v=[\d.]+)"/)?.[1];

async function get(address, options) {
  const response = await fetch(address, options);
  if (!response.ok) throw new Error(`${response.status} ${address}`);
  return response;
}

async function keepAll() {
  const page = await get(HOME, { cache: 'no-cache' });
  const html = await page.clone().text();
  if (!html.includes(`"src/main.js?v=${VERSION}"`)) throw new Error('The site has moved on to another version');
  // A server in the middle of an update may answer with the old script.
  const main = await get(new URL(`src/main.js?v=${VERSION}`, HOME).href);
  if (!(await main.text()).includes(`APP_VERSION = '${VERSION}'`)) throw new Error('The server is still updating');

  const isNew = !(await caches.has(CACHE));
  const cache = await caches.open(CACHE);
  const todo = [
    // The atlas index (#195) is the one kept file that is not a picture.
    ...[...scriptsIn(html), phaserIn(html), `assets/atlas/atlas.json?v=${VERSION}`, ...PICTURES.map((path) => `${path}?v=${VERSION}`)].map((path) => new URL(path, HOME).href)
  ];
  // The page has just loaded most of these, so they come from the
  // browser's own cache. Each is stored as it arrives: an answer nobody
  // reads holds its connection, and soon the next one cannot come.
  const store = async () => {
    while (todo.length) {
      const address = todo.shift();
      await cache.put(address, await get(address, { mode: 'cors', credentials: 'omit' }));
    }
  };
  try {
    await Promise.all(Array.from({ length: 12 }, store));
    await cache.put(HOME, page);
  } catch (error) {
    todo.length = 0;
    if (isNew) await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(keepAll().then(() => self.skipWaiting()));
});

// Other caches may belong to other pages of the same site.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

const kept = async (address) => (await caches.open(CACHE)).match(address, { ignoreVary: true });

async function page(request) {
  const fresh = fetch(request, { cache: 'no-cache' });
  const old = await kept(HOME);
  if (!old) return fresh;
  let timer;
  const silence = new Promise((resolve) => { timer = setTimeout(() => resolve(old), PATIENCE); });
  try {
    const answer = await Promise.race([fresh, silence]);
    // A redirect is for the browser to follow; an error page is no game.
    return answer.ok || answer.type === 'opaqueredirect' ? answer : old;
  } catch {
    return old;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    const isGame = [HOME, `${HOME}index.html`].includes(url.origin + url.pathname);
    if (isGame && url.searchParams.get('sw') !== 'off') event.respondWith(page(request));
    return;
  }
  const ours = url.href.startsWith(HOME) && url.searchParams.get('v') === VERSION;
  if (ours) {
    event.respondWith(kept(request.url).then((file) => file ?? fetch(request)));
  }
});
