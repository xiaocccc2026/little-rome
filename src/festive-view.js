// Draws the festival streets, the plants of the season, the children and the
// crier (#102); where they belong is in src/festive.js. `cityIso(x, y)` belongs
// to main.js, `trees()` gives the trees still standing and `glow` is the depth
// just above the night. With `calm` nothing here moves: no children, no crier.
import { festivalOn } from './events.js';
import { MOST, crierFor, festiveStreets, plantFrame, plantsFor, playgroundFor } from './festive.js';
import { facingFor, frameOf, walkFrame } from './people-art.js';
import { pictureUrl } from './picture-url.js';
import { dateOf } from './season.js';

const STILL = { plants: [22, 16], garland: [34, 46], lamp: [12, 28] };
const LIVELY = { hoop: [13, 13], crier: [14, 20], wares: [20, 20] };
const PLANT_DEPTH = -0.45; // on the ground, under everything that is built
const FLOWERS = new Set(['floralia', 'ceres', 'saturnalia']); // the others hang pennants
const CHILDREN = ['child-orange', 'child-green', 'child-orange'];
const LAMP = { flames: 3, bare: 3 }; // frames, and where the flames alone begin
const CALL = { every: 7, up: 0.35, lasts: 2.6 }; // seconds

export function loadFestive(load, calm) {
  for (const [name, [frameWidth, frameHeight]] of Object.entries(calm ? STILL : { ...STILL, ...LIVELY })) {
    load.spritesheet(`critter-${name}`, pictureUrl(`assets/critters/${name}.png`), { frameWidth, frameHeight });
  }
}

export function createFestiveView({ scene, city, cityIso, trees, calm, glow }) {
  const groups = { plants: [], garlands: [], lamps: [], children: [], crier: [] };
  const shown = {}; // group -> what it was made for
  let clock = 0;

  const picture = (name, x, y, depth, frame = 0) => scene.add.sprite(Math.round(x), Math.round(y), name, frame).setOrigin(0, 0).setDepth(depth);
  // The middle of a back edge of a street tile.
  const edgeOf = ({ tile, side }) => {
    const middle = cityIso(...tile);
    return { x: middle.x + (side === 'right' ? 12 : -12), y: middle.y - 6 };
  };

  const MAKE = {
    plants: ({ plants, season }) => plants.map((tile) => {
      const { x, y } = cityIso(...tile);
      return { sprite: picture('critter-plants', x - 11, y - 10, PLANT_DEPTH, plantFrame(season, tile)) };
    }),
    garlands: ({ garlands, festival }) => garlands.map((edge) => {
      const { x, y } = edgeOf(edge);
      const sprite = picture('critter-garland', x - 17, y - 38, y + 5, FLOWERS.has(festival.id) ? 0 : 1);
      return { sprite: sprite.setFlipX(edge.side === 'left') };
    }),
    lamps: ({ lamps }) => lamps.map((edge, index) => {
      const { x, y } = edgeOf(edge);
      const [left, top] = [x - 6, y - 24];
      // The flame once more above the night, or it would go dark with the rest.
      return { index, sprite: picture('critter-lamp', left, top, y + 5), flame: picture('critter-lamp', left, top, glow, LAMP.bare).setVisible(false) };
    }),
    children: ({ playground }) => {
      if (!playground) return [];
      const middle = cityIso(...playground.middle);
      const wide = playground.tiles.length > 1;
      const [rx, ry] = wide ? [27, 13] : [15, 7];
      const hoop = { hoop: true, sprite: picture('critter-hoop', 0, 0, 0), middle, rx, ry, lag: 0 };
      return [hoop, ...CHILDREN.slice(0, wide ? MOST.children : 2).map((look, index) => ({
        look, sprite: picture(`people-${look}`, 0, 0, 0), middle, rx, ry, lag: (wide ? 0.5 : 0.9) + index * (wide ? 0.75 : 1.3)
      }))];
    },
    crier: ({ crier }) => {
      if (!crier) return [];
      const { x, y } = edgeOf(crier);
      const stand = { x: x + (crier.side === 'right' ? 5 : -5), y: y + 3 };
      return [{
        sprite: picture('critter-crier', stand.x - 7, stand.y - 18, stand.y + 3).setFlipX(crier.side === 'left'),
        bubble: picture('critter-wares', stand.x - 10, stand.y - 38, stand.y + 40).setVisible(false)
      }];
    }
  };
  const partsOf = ({ sprite, flame, bubble }) => [sprite, flame, bubble].filter(Boolean);
  const each = (name, what) => groups[name].forEach((one) => partsOf(one).forEach(what));

  // Round and round, now one way and now the other; the hoop rolls ahead.
  function play() {
    const lap = Math.floor(clock / 14);
    const way = lap % 2 ? -1 : 1;
    const turn = clock % 14;
    // They stop for a moment before they turn round.
    const angle = way * Math.min(turn, 12.5) * 1.5;
    const still = turn > 12.5;
    for (const { hoop, look, sprite, middle, rx, ry, lag } of groups.children) {
      const at = angle - way * lag;
      const [x, y] = [Math.round(middle.x + Math.cos(at) * rx), Math.round(middle.y + Math.sin(at) * ry)];
      if (hoop) {
        const flat = Math.abs(Math.sin(at)) < 0.5 ? 2 : 0; // seen from its edge at the turns
        sprite.setFrame(flat + (still ? 0 : Math.floor(clock / 0.12) % 2)).setPosition(x - 6, y - 11).setDepth(y + 3);
        continue;
      }
      const [dx, dy] = [-Math.sin(at) * way * 2, Math.cos(at) * way];
      const [alongX, alongY] = [dy + dx, dy - dx];
      const { row, flip } = Math.abs(alongX) > Math.abs(alongY) ? facingFor(alongX, 0) : facingFor(0, alongY);
      const { width, anchorX, anchorY } = frameOf(look);
      sprite.setFrame(row * 4 + (still ? 1 : walkFrame(clock * 30 + lag * 7))).setFlipX(flip)
        .setPosition(x - (flip ? width - anchorX : anchorX), y - anchorY).setDepth(y + 3);
    }
  }
  function call() {
    const since = clock % CALL.every;
    const calling = since < CALL.lasts;
    for (const { sprite, bubble } of groups.crier) {
      sprite.setFrame(!calling ? 0 : since < CALL.up || since > CALL.lasts - CALL.up ? 1 : 2);
      bubble.setVisible(calling && since > CALL.up).setFrame(Math.floor(clock / CALL.every) % 4);
    }
  }

  // Only what has changed is made again.
  let built = '';
  let places = {};
  function settle() {
    const festival = festivalOn(city);
    const { season } = dateOf(city.gameDay);
    const count = [city.roads, city.residences, city.walls, city.buildings, city.aqueducts, city.projects].map(({ length }) => length).join()
      + city.decor.map(({ x, y }) => `;${x},${y}`).join('');
    const open = city.buildings.filter(({ kind, complete, fire }) => kind === 'market' && complete && !fire).length;
    const lived = city.residences.some(({ residents }) => residents > 0);
    const now = `${count} ${open} ${lived}`;
    const streets = `${festival?.id} ${festival?.size}`;
    if (now !== built || places.streets !== streets) {
      if (now !== built) {
        places = {
          plants: plantsFor(city, trees()),
          playground: calm ? null : playgroundFor(city, trees()),
          crier: calm ? null : crierFor(city, trees())
        };
      }
      built = now;
      Object.assign(places, { streets, festival, ...festiveStreets(city, trees(), festival) });
    }
    const made = { ...places, season };
    const wanted = {
      plants: `${season} ${places.plants.join(' ')}`, garlands: JSON.stringify([streets, places.garlands]),
      lamps: JSON.stringify(places.lamps), children: JSON.stringify(places.playground), crier: JSON.stringify(places.crier)
    };
    for (const [name, key] of Object.entries(wanted)) {
      if (shown[name] === key) continue;
      each(name, (sprite) => sprite.destroy());
      groups[name] = MAKE[name](made);
      shown[name] = key;
    }
  }

  settle();
  let out = null; // are the children and the crier out?
  return {
    settle, // once a day
    update(seconds, { night, wet }) {
      clock += seconds;
      for (const { index, sprite, flame } of groups.lamps) {
        const frame = calm ? 0 : Math.floor(clock / 0.16 + index) % LAMP.flames;
        sprite.setFrame(frame);
        flame.setFrame(LAMP.bare + frame).setVisible(night);
      }
      const now = !night && !wet;
      if (now !== out || !now) {
        for (const name of ['children', 'crier']) groups[name].forEach(({ sprite, bubble }) => { sprite.setVisible(now); bubble?.setVisible(false); });
        out = now;
      }
      if (!now) return;
      play();
      call();
    }
  };
}
