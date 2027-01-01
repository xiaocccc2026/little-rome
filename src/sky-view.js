// Draws the night and the weather (#70) from the rules in src/sky.js: one
// dark blue layer over the map, lights on top of it, and at most 120 drops
// or flakes from one picture. The ground is never painted again.
import { CITY_ART, houseArt, housePlace } from './city-art.js';
import { SKY, darknessAt, litArt, litHomes, nextSky, staysOut, torchTiles, weatherOn } from './sky.js';
import { pictureUrl } from './picture-url.js';

const HOUSES = [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((level) => (level < 2 ? [''] : ['', 'b', 'c']).map((look) => `house-${level}${look}`)), 'villa', 'villa-b', 'villa-site']; // (#175)
const NIGHT = { colour: 0x1f3a5c, alpha: 0.54 };
const TORCH = { width: 11, height: 32, anchor: [5, 32], every: 120 };
const POOL = { art: 'torch-light', anchor: [24, 12] }; // the light on the ground
const DROPS = 120;
const WEATHER_ART = ['rain', 'splash', 'snow', 'snow-big'];
const SHEET = [512, 1024]; // room for the light of some two hundred houses
const AT_ONCE = 5; // lights worked out in one frame

export function loadSky(load) {
  for (const art of HOUSES) load.image(litArt(art), pictureUrl(`assets/sky/${litArt(art)}.png`));
  for (const art of [...WEATHER_ART, POOL.art]) load.image(`sky-${art}`, pictureUrl(`assets/sky/${art}.png`));
  load.spritesheet('sky-torch', pictureUrl('assets/sky/torch.png'), { frameWidth: TORCH.width, frameHeight: TORCH.height });
}

// `hiders()` gives the pictures that can stand in front of a light;
// `people()` everyone in the street. `depth` is where the dark layer goes:
// above the map, below the labels.
export function createSkyView({ scene, city, cityIso, world, depth, hiders, people }) {
  const { textures, add } = scene;
  const camera = scene.cameras.main;
  // Three times the map each way: from afar the meadow goes on past its edge (#85).
  const dark = add.rectangle(-world.width, -world.height, world.width * 3, world.height * 3, NIGHT.colour).setOrigin(0, 0).setDepth(depth).setAlpha(0);

  // Solid pixels of a picture, read once.
  const reader = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const solids = new Map();
  function solid(key) {
    if (!solids.has(key)) {
      const { source, cutX, cutY, cutWidth: width, cutHeight: height } = textures.getFrame(key);
      Object.assign(reader.canvas, { width, height });
      reader.drawImage(source.image, cutX, cutY, width, height, 0, 0, width, height);
      const { data } = reader.getImageData(0, 0, width, height);
      const pixels = new Uint8Array(width * height);
      for (let i = 0; i < pixels.length; i += 1) pixels[i] = data[i * 4 + 3] > 0 ? 1 : 0;
      solids.set(key, { width, height, pixels });
    }
    return solids.get(key);
  }
  const inFront = (list, left, top, width, height, from) => list.filter((sprite) => sprite.depth > from
    && sprite.x < left + width && sprite.x + sprite.width > left && sprite.y < top + height && sprite.y + sprite.height > top);
  const covers = (sprite, x, y) => {
    const { width, height, pixels } = solid(sprite.texture.key);
    const [px, py] = [Math.floor(x - sprite.x), Math.floor(y - sprite.y)];
    return px >= 0 && py >= 0 && px < width && py < height && pixels[py * width + px] === 1;
  };

  // The lights lie above the dark layer, so what stands in front of them
  // has to be cut out: one sheet holds each light as it can be seen.
  if (textures.exists('sky-lights')) textures.remove('sky-lights');
  const sheet = textures.createCanvas('sky-lights', ...SHEET);
  const paper = sheet.getContext();
  let shelf = { x: 0, y: 0, height: 0 };
  function slot(width, height) {
    if (shelf.x + width > SHEET[0]) shelf = { x: 0, y: shelf.y + shelf.height, height: 0 };
    if (shelf.y + height > SHEET[1]) return null; // full: this one stays dark
    const at = { x: shelf.x, y: shelf.y };
    shelf.x += width + 1;
    shelf.height = Math.max(shelf.height, height + 1);
    return at;
  }

  const lights = new Map(); // what it is -> { image, item, ... }
  let torches = [];
  let waiting = []; // lights still to be cut
  let drawnFor = '';
  let changed = false;

  const wanted = () => [
    ...litHomes(city.residences, 1).map((home) => {
      const { art, x, y } = housePlace(home);
      const [ax, ay] = CITY_ART[art].anchor;
      const at = cityIso(x, y);
      return { id: `${home.x},${home.y}`, key: litArt(art), left: at.x - ax, top: at.y + 12 - ay, home };
    }),
    ...torches.map(({ x, y, id }) => ({ id, key: `sky-${POOL.art}`, left: x - POOL.anchor[0], top: y - POOL.anchor[1], pool: true, y }))
  ];
  function placeTorches(list) {
    torches.forEach(({ sprite }) => sprite.destroy());
    torches = [];
    // Beside the road, at whichever corner nothing hides it.
    const spotAt = (tileX, tileY) => {
      const at = cityIso(tileX, tileY);
      return [[20, 12], [-20, 12], [0, 3], [0, 21]].map(([dx, dy]) => ({ x: at.x + dx, y: at.y + dy })).find(({ x, y }) => {
        const [left, top] = [x - TORCH.anchor[0], y - TORCH.anchor[1]];
        const front = inFront(list, left, top, TORCH.width, TORCH.height, y);
        for (let py = 0; py < TORCH.height; py += 2) {
          for (let px = 2; px < 9; px += 2) if (front.some((sprite) => covers(sprite, left + px, top + py))) return false;
        }
        return true;
      });
    };
    for (const [tileX, tileY] of torchTiles(city, { fits: (x, y) => Boolean(spotAt(x, y)) })) {
      const spot = spotAt(tileX, tileY);
      const sprite = add.sprite(spot.x - TORCH.anchor[0], spot.y - TORCH.anchor[1], 'sky-torch', 0)
        .setOrigin(0, 0).setDepth(depth + 2).setVisible(false);
      torches.push({ ...spot, sprite, id: `torch ${tileX},${tileY}` });
    }
  }
  // Has a house, a tree or a road changed? Then all lights are cut again,
  // a few in each frame; until then the old ones stay.
  let looked = 0;
  function prepare(now, force = false) {
    if (!waiting.length && now - looked > 700) {
      const list = hiders();
      // Reading a picture for the first time is slow on a phone: a few at a
      // time, before anything is worked out.
      const unread = [...new Set([...list.map(({ texture }) => texture.key), ...wanted().map(({ key }) => key)])]
        .filter((key) => !solids.has(key));
      if (unread.length) {
        (force ? unread : unread.slice(0, 2)).forEach(solid);
        if (!force) return;
      }
      looked = now;
      const signature = `${city.roads.length} ${list.map(({ x, y, texture }) => `${x},${y},${texture.key}`).join(' ')}`
        + city.residences.map(({ residents, fire }) => (residents > 0 && !fire ? 1 : 0)).join('');
      if (signature !== drawnFor) {
        drawnFor = signature;
        placeTorches(list);
        waiting = wanted();
        const keep = new Set(waiting.map(({ id }) => id));
        lights.forEach((light, id) => {
          if (!keep.has(id)) light.image.destroy();
          if (!keep.has(id)) lights.delete(id);
        });
        lights.forEach((light) => { light.old = true; });
        shelf = { x: 0, y: 0, height: 0 };
        paper.clearRect(0, 0, ...SHEET);
        changed = true;
        return;
      }
    }
    if (!waiting.length) return;
    const list = hiders();
    waiting.splice(0, force ? waiting.length : AT_ONCE).forEach((light) => cut(light, list));
    if (!waiting.length) finish();
  }
  const cuts = [];
  function cut({ id, key, left, top, home, pool, y }, list) {
    const { width, height, pixels } = solid(key);
    const from = pool ? y : cityIso(home.x, home.y).y;
    const front = inFront(list, left, top, width, height, from).filter((sprite) => sprite.x !== left || sprite.y !== top);
    const at = slot(width, height);
    if (!at) return;
    paper.drawImage(textures.getFrame(key).source.image, at.x, at.y);
    for (let i = 0; i < pixels.length && front.length; i += 1) {
      if (!pixels[i]) continue;
      const [px, py] = [i % width, Math.floor(i / width)];
      if (front.some((sprite) => covers(sprite, left + px, top + py))) paper.clearRect(at.x + px, at.y + py, 1, 1);
    }
    cuts.push({ id, left, top, home, pool, at, width, height });
  }
  function finish() {
    if (!changed) return;
    changed = false;
    lights.forEach(({ image }) => image.destroy());
    lights.clear();
    sheet.getFrameNames().forEach((name) => sheet.remove(name));
    for (const { id, left, top, home, pool, at, width, height } of cuts.splice(0)) {
      sheet.add(id, 0, at.x, at.y, width, height);
      lights.set(id, { home, pool, image: add.image(left, top, 'sky-lights', id).setOrigin(0, 0).setDepth(depth + 1).setVisible(false) });
    }
    sheet.refresh();
  }

  // Rain and snow share one picture, so they are drawn in one go.
  const frames = {};
  if (!textures.exists('sky-weather')) {
    const all = textures.createCanvas('sky-weather', 32, 16);
    let x = 0;
    for (const art of WEATHER_ART) {
      const image = textures.get(`sky-${art}`).getSourceImage();
      all.getContext().drawImage(image, x, 0);
      all.add(art, 0, x, 0, image.width, image.height);
      x += image.width + 1;
    }
    all.refresh();
  }
  const air = add.blitter(0, 0, 'sky-weather').setDepth(depth - 1);
  const drops = Array.from({ length: DROPS }, (_, index) => ({
    bob: air.create(0, 0, WEATHER_ART[0]), index, x: Math.random() * 4000, y: Math.random() * 4000, left: Math.random(), splash: 0
  }));
  let shown = 0; // how much of the weather is out, 0 to 1
  let kind = 'clear';
  const wrap = (value, from, size) => from + ((((value - from) % size) + size) % size);
  function moveWeather(seconds, now, wantedKind) {
    // It eases off before another kind begins.
    if (wantedKind !== kind && shown <= 0) kind = wantedKind;
    shown = Math.min(1, Math.max(0, shown + seconds * (wantedKind === kind && kind !== 'clear' ? 0.5 : -0.5)));
    air.setVisible(shown > 0);
    if (shown <= 0) return;
    const { x: left, y: top, width, height } = camera.worldView;
    const snow = kind === 'snow';
    const count = shown * DROPS;
    for (const drop of drops) {
      const { bob, index } = drop;
      bob.visible = index < count;
      if (!bob.visible) continue;
      if (snow) {
        const big = index % 4 === 0;
        drop.y += seconds * (big ? 34 : 24);
        drop.x += seconds * Math.sin(now / 900 + index) * 12;
        if (frames[index] !== kind) bob.setFrame(big ? 'snow-big' : 'snow');
      } else if (drop.splash > 0) {
        drop.splash -= seconds;
        if (drop.splash <= 0) {
          bob.setFrame('rain');
          drop.x += 97;
          drop.y -= 120 + (index % 7) * 30;
          drop.left = 0.25 + (index % 5) * 0.12;
        }
      } else {
        if (frames[index] !== kind) bob.setFrame('rain');
        drop.y += seconds * 420;
        drop.x -= seconds * 110;
        drop.left -= seconds;
        if (drop.left <= 0) {
          drop.splash = 0.14;
          bob.setFrame('splash');
        }
      }
      frames[index] = kind;
      drop.x = wrap(drop.x, left, width);
      drop.y = wrap(drop.y, top, height);
      bob.x = Math.round(drop.x);
      bob.y = Math.round(drop.y);
    }
  }

  let at = 0;
  let darkness = 0;
  let torchesOn = true; // the story town puts them out (#202)
  let falling = 'clear';
  const hidden = new Set(); // people who went home for the night
  const alphaOf = (person, alpha) => {
    person.sprite.setAlpha(alpha);
    person.shadow.setAlpha(alpha);
  };
  function sendHome() {
    const now = new Set();
    if (darkness > 0) people().forEach((person, index) => { if (!staysOut(index)) now.add(person); });
    hidden.forEach((person) => { if (!now.has(person) && person.sprite.scene) alphaOf(person, 1); });
    hidden.clear();
    now.forEach((person) => {
      hidden.add(person);
      alphaOf(person, 1 - darkness);
    });
  }

  function show(now) {
    dark.setAlpha(darkness * NIGHT.alpha).setVisible(darkness > 0);
    const lit = new Set(darkness > 0 ? litHomes(city.residences, darkness) : []);
    lights.forEach(({ image, home, pool }) => {
      image.setVisible(pool ? torchesOn && darkness > 0 : lit.has(home));
      if (pool) image.setAlpha(darkness);
    });
    torches.forEach(({ sprite }, index) => {
      sprite.setVisible(torchesOn && darkness > 0).setAlpha(darkness);
      if (darkness > 0) sprite.setFrame((Math.floor(now / TORCH.every) + index) % 4);
    });
    sendHome();
  }

  return {
    // `hold`: not now, the ground is being painted. `night`, `weather`:
    // what the player wants to see. `bright`: the ending's view.
    update(seconds, now, { paused, hold, night, weather, bright }) {
      if (!paused) at = night ? nextSky(at, seconds, { hold }) : 0;
      const before = darkness;
      darkness = bright || !night ? 0 : darknessAt(at);
      if (night && at > SKY.day - 10 && !hold) prepare(now);
      if (darkness > 0 || before > 0) show(now);
      falling = weather && !bright ? weatherOn(city.gameDay) : 'clear';
      moveWeather(paused ? 0 : seconds, now, falling);
      if (bright) air.setVisible(false);
    },
    isAway: (person) => darkness > 0.5 && hidden.has(person),
    // A picture for the album shows everyone, by daylight.
    byDay(take) {
      hidden.forEach((person) => alphaOf(person, 1));
      try {
        return take();
      } finally {
        hidden.forEach((person) => alphaOf(person, 1 - darkness));
      }
    },
    get darkness() { return darkness; },
    get weather() { return falling; },
    // The night for a postcard (#76): what shines, wherever it is dark or not.
    lightOf: (home) => textures.get(litArt(houseArt(home))).getSourceImage(),
    torchesFor() {
      const spots = torches.length ? torches : torchTiles(city).map(([x, y]) => {
        const at = cityIso(x, y);
        return { x: at.x + 20, y: at.y + 12 };
      });
      return spots.map(({ x, y }) => ({
        x: x - TORCH.anchor[0], y: y - TORCH.anchor[1], depth: y, frame: textures.getFrame('sky-torch', 0),
        light: { image: textures.get(`sky-${POOL.art}`).getSourceImage(), x: TORCH.anchor[0] - POOL.anchor[0], y: TORCH.anchor[1] - POOL.anchor[1], frame: textures.getFrame('sky-torch', 0) }
      }));
    },
    // For looking at a night without waiting for it.
    skipTo(seconds) { at = seconds; looked = 0; },
    // The story holds the sky at dusk: cut the lamps now, in one go,
    // so a window that should be lit is lit before anyone speaks of
    // it (#202). Two passes: one to notice, one to cut.
    refreshLights(now) { looked = 0; prepare(now, true); prepare(now, true); show(now); },
    setTorches(on) { torchesOn = on; }
  };
}
