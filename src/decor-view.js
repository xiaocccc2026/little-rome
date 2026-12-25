// Draws what the player put down (#111, src/decor.js). Flower beds, benches
// and cypresses stand on the map like everything else, so photos and
// postcards show them; paving is painted into the ground, like a street.
// `cityIso(x, y)` and `placeArt(art, x, y)` belong to main.js, `season()`
// says which one the map shows.
import { pictureUrl } from './picture-url.js';

// From the lower corner of the tile, as in docs/art/pixel-sample/decor.json.
export const DECOR_ART = Object.freeze({
  'flowers-spring': [20, 26], 'flowers-summer': [20, 26], 'flowers-autumn': [20, 26], 'flowers-winter': [20, 26],
  'bench-x': [11, 23], 'bench-x-winter': [11, 24], 'bench-y': [11, 23], 'bench-y-winter': [11, 24],
  paving: [24, 24]
});
export const PAVING = 'decor-paving'; // the ground tile
const HALF_TILE = 12; // from the middle of a tile down to its lower corner

// The picture for one of them, or null when it is none of ours: the cypress
// is the one the map always had, and paving is ground.
export function decorArt(kind, season) {
  if (kind === 'flowers') return `flowers-${season}`;
  if (kind.startsWith('bench')) return season === 'winter' ? `${kind}-winter` : kind;
  return null;
}

export function loadDecor(load) {
  for (const art of Object.keys(DECOR_ART)) load.image(`decor-${art}`, pictureUrl(`assets/decor/${art}.png`));
}

export function createDecorView({ scene, city, cityIso, placeArt, season, markDepth }) {
  const sprites = new Map(); // item -> { key, sprite }
  let paved = new Set();

  function draw({ kind, x, y }, key) {
    const p = cityIso(x, y);
    const [left, top] = kind === 'cypress'
      ? [Math.round(p.x - scene.textures.get(key).getSourceImage().width / 2), p.y - scene.textures.get(key).getSourceImage().height + 2]
      : [p.x - DECOR_ART[key.slice('decor-'.length)][0], p.y + HALF_TILE - DECOR_ART[key.slice('decor-'.length)][1]];
    return scene.add.image(left, top, key).setOrigin(0, 0).setDepth(p.y);
  }

  // Make the map show city.decor as it is now, in this season's pictures.
  function update() {
    paved = new Set(city.decor.filter(({ kind }) => kind === 'paving').map(({ x, y }) => `${x},${y}`));
    const left = new Set(city.decor);
    sprites.forEach(({ sprite }, item) => {
      if (left.has(item)) return;
      sprite.destroy();
      sprites.delete(item);
    });
    for (const item of city.decor) {
      if (item.kind === 'paving') continue;
      const key = item.kind === 'cypress' ? 'cypress' : `decor-${decorArt(item.kind, season())}`;
      const shown = sprites.get(item);
      if (shown?.key === key || !scene.textures.exists(key)) continue;
      shown?.sprite.destroy();
      sprites.set(item, { key, sprite: draw(item, key) });
    }
  }

  return {
    update,
    isPaved: (x, y) => paved.has(`${x},${y}`),
    // They throw the same round shadow as the cypresses that were there.
    cypresses: () => city.decor.filter(({ kind }) => kind === 'cypress').map(({ x, y }) => ({ art: 'cypress', x, y })),
    sprites: () => [...sprites.values()].map(({ sprite }) => sprite),
    // The one under the finger, if nothing at `depth` stands in front of it.
    pick(px, py, depth = -Infinity) {
      const touched = [...sprites].filter(([, { sprite }]) => sprite.depth >= depth
        && scene.textures.getPixelAlpha(Math.floor(px - sprite.x), Math.floor(py - sprite.y), sprite.texture.key) > 0);
      return touched.sort((a, b) => b[1].sprite.depth - a[1].sprite.depth)[0]?.[0] ?? null;
    },
    // Not here: a red mark for a moment.
    refuse(x, y) {
      const mark = placeArt('mark-no', x, y).setDepth(markDepth);
      scene.time.delayedCall(600, () => mark.destroy());
    }
  };
}
