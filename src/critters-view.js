// Draws the animals and the hearth smoke (#95); where they belong is in
// src/critters.js. `cityIso(x, y)` belongs to main.js, `trees()` gives the
// trees still standing and `people()` everyone in the street, as { x, y }.
import { CHIMNEYS, MOST, hearthsOf, nextStep, pastureFor, streetsOf, yardsFor } from './critters.js';
import { CITY_ART, houseArt, housePlace } from './city-art.js';
import { pictureUrl } from './picture-url.js';

const SHEETS = {
  'cat-orange': [14, 11], 'cat-grey': [14, 11], 'cat-black': [14, 11], dog: [17, 12], pigeon: [12, 9], sheep: [16, 11], hearth: [12, 20]
};
const COATS = ['cat-orange', 'cat-grey', 'cat-black'];
const SHY = { x: 30, y: 18 }; // pixels between a pigeon's square and a walker
const between = (low, high) => low + Math.random() * (high - low);

export function loadCritters(load) {
  for (const [name, [frameWidth, frameHeight]] of Object.entries(SHEETS)) {
    load.spritesheet(`critter-${name}`, pictureUrl(`assets/critters/${name}.png`), { frameWidth, frameHeight });
  }
}

export function createCrittersView({ scene, city, cityIso, trees, people }) {
  let shown = {}; // group -> what it was made for
  const groups = { cats: [], dogs: [], pigeons: [], sheep: [], hearths: [] };
  let streets = new Set();
  let squares = [];

  const make = (name, x, y, more) => ({
    name, x, y, goal: null, wait: between(0, 4), clock: between(0, 2), left: false,
    sprite: scene.add.sprite(0, 0, `critter-${name}`).setOrigin(0, 0), ...more
  });
  // The feet are in the middle of the bottom edge.
  const draw = (one, frame, lift = 0) => {
    const [width, height] = SHEETS[one.name];
    const [x, y] = [Math.round(one.x), Math.round(one.y)];
    one.sprite.setFrame(frame).setFlipX(one.left).setPosition(x - (width >> 1), y - height + 2 - Math.round(lift)).setDepth(one.y + 3 + lift);
  };
  // Walks towards `goal`; true once there.
  const walk = (one, seconds, speed) => {
    const [dx, dy] = [one.goal.x - one.x, one.goal.y - one.y];
    const far = Math.hypot(dx, dy);
    const step = Math.min(far, speed * seconds);
    if (far > 0) {
      one.x += dx / far * step;
      one.y += dy / far * step;
      if (Math.abs(dx) > 0.5) one.left = dx < 0;
    }
    return far <= step;
  };
  const beat = (one, seconds, count) => Math.floor(one.clock / seconds) % count;

  const MOVES = {
    cats(one, seconds) {
      one.wait -= seconds;
      if (one.wait > 0) return draw(one, beat(one, 0.9, 5) === 4 ? 1 : 0);
      one.goal ??= cityIso(...one.tiles[one.at ^= 1]);
      draw(one, 2 + beat(one, 0.13, 4));
      if (walk(one, seconds, 15)) Object.assign(one, { goal: null, wait: between(6, 16) });
      return null;
    },
    dogs(one, seconds) {
      one.wait -= seconds;
      if (one.wait > 0) return draw(one, 1);
      if (!one.goal) {
        const next = nextStep(streets, one.tile, one.from, Math.random());
        if (!next) return draw(one, 1);
        const middle = cityIso(...next);
        Object.assign(one, { from: one.tile, tile: next, goal: { x: middle.x + one.side, y: middle.y + 3 } });
      }
      draw(one, beat(one, 0.1, 4));
      if (walk(one, seconds, 32)) Object.assign(one, { goal: null, wait: Math.random() < 0.12 ? between(1, 4) : 0 });
      return null;
    },
    sheep(one, seconds) {
      one.wait -= seconds;
      if (one.wait > 0) return draw(one, beat(one, 4, 3) === 2 ? 0 : 1 + beat(one, 0.5, 2));
      if (!one.goal) {
        const middle = cityIso(...one.pasture);
        // Inside the diamond of nine tiles.
        const [u, v] = [between(-1, 1), between(-1, 1)];
        one.goal = { x: middle.x + (u - v) * 24, y: middle.y + (u + v) * 12 };
      }
      draw(one, beat(one, 0.25, 2) ? 3 : 0);
      if (walk(one, seconds, 8)) Object.assign(one, { goal: null, wait: between(5, 18) });
      return null;
    },
    hearths(one) {
      draw(one, beat(one, 0.35, 4));
    }
  };

  // The flock: down on a square, or up in the air on the way to the next.
  const flock = { square: 0, air: 0, rest: 0 };
  const FLIGHT = 1.3;
  const REST = 3;
  function movePigeons(seconds, scared) {
    if (!groups.pigeons.length) return;
    if (flock.air > 0) {
      const before = flock.air;
      flock.air += seconds;
      // Away, a while out of sight, and down on the next square.
      if (before <= FLIGHT && flock.air > FLIGHT) flock.square = (flock.square + 1) % squares.length;
      if (flock.air > FLIGHT * 2 + REST) flock.air = 0;
    } else if (scared) flock.air = 0.001;
    const middle = cityIso(...squares[flock.square]);
    const up = flock.air === 0 ? 0 : flock.air <= FLIGHT ? flock.air / FLIGHT : Math.max(0, Math.min(1, (FLIGHT * 2 + REST - flock.air) / FLIGHT));
    const gone = up >= 1;
    for (const one of groups.pigeons) {
      Object.assign(one, { x: middle.x + one.spot[0] + up * 90 * one.wing, y: middle.y + one.spot[1] });
      if (up > 0) one.left = one.wing < 0 === flock.air <= FLIGHT;
      one.sprite.setVisible(!gone);
      if (gone) continue;
      const pecks = beat(one, 0.28, 7);
      draw(one, up > 0 ? 2 + beat(one, 0.1, 2) : pecks === 1 || pecks === 3 ? 1 : 0, up * 130);
      one.sprite.setAlpha(up > 0.75 ? 0.5 : 1);
    }
  }

  const MAKE = {
    cats: ({ cats }) => cats.map((tiles, index) => {
      const { x, y } = cityIso(...tiles[0]);
      return make(COATS[index], x, y, { tiles, at: 0 });
    }),
    pigeons: ({ pigeons }) => {
      squares = pigeons;
      Object.assign(flock, { square: 0, air: 0 });
      return squares.length === 0 ? [] : [[-13, 1], [-3, -6], [2, 3], [12, -3], [-7, 8], [15, 6]].slice(0, MOST.pigeons)
        .map((spot, index) => make('pigeon', 0, 0, { spot, wing: (index % 2 ? 1 : -1) * (0.7 + index * 0.1), left: index % 3 === 0 }));
    },
    sheep: ({ pasture }) => (pasture ? [[-0.6, -0.5], [0.5, -0.7], [0.1, 0.4], [-0.8, 0.7]].slice(0, MOST.sheep) : []).map(([u, v], index) => {
      const middle = cityIso(...pasture);
      return make('sheep', middle.x + (u - v) * 24, middle.y + (u + v) * 12, { pasture, left: index % 2 === 0, wait: between(1, 12) });
    }),
    hearths: ({ hearths }) => hearths.map((home) => {
      const { art, x, y } = housePlace(home);
      const front = cityIso(x, y);
      const { anchor } = CITY_ART[art];
      const [left, top] = CHIMNEYS[art];
      const one = make('hearth', front.x - anchor[0] + left, front.y + 12 - anchor[1] + top, {});
      return Object.assign(one, { base: front.y });
    })
  };
  const clear = (name) => {
    groups[name].forEach(({ sprite }) => sprite.destroy());
    groups[name] = [];
  };
  // Only what has changed is made again, so nobody jumps every day.
  let built = '';
  let places = {};
  function settle() {
    // Looking all over the map takes a while: only after something was built.
    const count = [city.roads, city.residences, city.walls, city.buildings, city.aqueducts, city.projects].map(({ length }) => length).join()
      + city.decor.map(({ x, y }) => `;${x},${y}`).join('');
    if (count !== built) {
      built = count;
      places = { ...yardsFor(city, trees()), pasture: pastureFor(city, trees()) };
      streets = streetsOf(city);
    }
    places.hearths = hearthsOf(city);
    const now = {
      cats: String(places.cats), pigeons: String(places.pigeons), sheep: String(places.pasture),
      hearths: places.hearths.map((home) => `${home.x},${home.y},${houseArt(home)}`).join(' ')
    };
    for (const [name, made] of Object.entries(now)) {
      if (shown[name] === made) continue;
      clear(name);
      groups[name] = MAKE[name](places);
    }
    shown = now;
    const lost = groups.dogs.some(({ tile }) => !streets.has(String(tile)));
    if (lost || (!groups.dogs.length && streets.size > 8)) {
      clear('dogs');
      const tiles = [...streets].map((key) => key.split(',').map(Number));
      groups.dogs = Array.from({ length: streets.size > 8 ? MOST.dogs : 0 }, (_, index) => {
        const tile = tiles[Math.floor((index + 0.5) * tiles.length / MOST.dogs)];
        const middle = cityIso(...tile);
        const side = index ? 5 : -5;
        return make('dog', middle.x + side, middle.y + 3, { tile, from: null, side });
      });
    }
  }

  const show = (name, on) => groups[name].forEach(({ sprite }) => sprite.setVisible(on));
  settle();
  return {
    settle, // once a day
    // All away or all back, when the battery is spared (#127).
    show(on) {
      for (const name of Object.keys(groups)) show(name, on);
    },
    update(seconds, { night, wet }) {
      for (const all of Object.values(groups)) all.forEach((one) => { one.clock += seconds; });
      for (const name of ['cats', 'dogs']) groups[name].forEach((one) => MOVES[name](one, seconds));
      show('sheep', !night);
      if (!night) groups.sheep.forEach((one) => MOVES.sheep(one, seconds));
      show('hearths', !wet);
      if (!wet) groups.hearths.forEach((one) => { MOVES.hearths(one); one.sprite.setDepth(one.base + 1); });
      if (night || wet || !squares.length) {
        show('pigeons', false);
        return;
      }
      const { x, y } = cityIso(...squares[flock.square]);
      movePigeons(seconds, people().some((person) => Math.abs(person.x - x) < SHY.x && Math.abs(person.y - y) < SHY.y));
    }
  };
}
