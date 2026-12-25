// Draws the life on the river (#101); where it goes is in src/river-life.js.
// `cityIso(x, y)`, `makePerson`, `movePerson` and `removePerson` belong to
// main.js; `harbour` is what createHarbourView gave.
import { pictureUrl } from './picture-url.js';
import { RIVER_MOST, glintsFor, glitterFor, laneFor, pondFor } from './river-life.js';

const SHEETS = { fisher: [60, 44], drake: [14, 10], duck: [14, 10], glint: [11, 5], wake: [132, 72] };
const WATER = -0.45; // on the river, under everything that stands
// From the quay over the planks to the ship; tiles.
const GANGWAYS = [[[12, 14.2], [11.6, 14.9], [10.8, 15.2]], [[11.4, 13.6], [11, 14.8], [10.8, 15.8]]];
const LOADS = ['immigrant', 'man-blue'];
const EMPTY = ['man-yellow', 'man-white'];
const NET = [[4, 0.5], [5, 5], [6, 1], [7, 0.8]]; // frame, seconds
const between = (low, high) => low + Math.random() * (high - low);

export function loadRiverLife(load) {
  for (const [name, [frameWidth, frameHeight]] of Object.entries(SHEETS)) {
    load.spritesheet(`river-${name}`, pictureUrl(`assets/critters/${name}.png`), { frameWidth, frameHeight });
  }
}

export function createRiverLifeView({ scene, city, cityIso, harbour, makePerson, movePerson, removePerson }) {
  const sprite = (name) => scene.add.sprite(0, 0, `river-${name}`).setOrigin(0, 0);
  let clock = 0;
  const beat = (seconds, count, from = 0) => Math.floor((clock + from) / seconds) % count;

  let lane = null;
  let boat = null; // { sprite, at, to, casting }
  function moveBoat(seconds, out) {
    boat?.sprite.setVisible(out);
    if (!boat || !out) return;
    const [from, to] = [cityIso(...lane.from), cityIso(...lane.to)];
    let frame;
    if (boat.casting !== null) {
      boat.casting += seconds;
      let left = boat.casting;
      frame = NET.find(([, long]) => (left -= long) < 0)?.[0];
      if (frame === undefined) Object.assign(boat, { casting: null, to: between(0, 1) });
    }
    if (boat.casting === null) {
      frame = beat(0.28, 4);
      const step = 7 * seconds / (to.x - from.x);
      const far = boat.to - boat.at;
      boat.at += Math.sign(far) * Math.min(step, Math.abs(far));
      if (Math.abs(far) <= step) boat.casting = 0;
    }
    const x = Math.round(from.x + (to.x - from.x) * boat.at);
    const y = Math.round(from.y + (to.y - from.y) * boat.at);
    boat.sprite.setFrame(frame).setPosition(x - 30, y - 26 + beat(1.1, 2)).setDepth(y + 2);
  }

  let pond = null;
  let ducks = [];
  let swim = { at: 0.2, to: 0.8, rest: 0 };
  function moveDucks(seconds, out) {
    ducks.forEach((one) => one.setVisible(out));
    if (!ducks.length || !out) return;
    const [from, to] = [cityIso(...pond.from), cityIso(...pond.to)];
    const far = swim.to - swim.at;
    const step = 6 * seconds / (to.x - from.x);
    if (swim.rest > 0) {
      swim.rest -= seconds;
      if (swim.rest <= 0) swim.to = swim.at > 0.5 ? between(0, 0.35) : between(0.65, 1);
    } else {
      swim.at += Math.sign(far) * Math.min(step, Math.abs(far));
      if (Math.abs(far) <= step) swim.rest = between(4, 9);
    }
    const left = swim.to < swim.at || (swim.rest > 0 && swim.left);
    swim.left = left;
    ducks.forEach((one, index) => {
      // In a line, the drake in front.
      const at = swim.at + (left ? 1 : -1) * index * 15 / (to.x - from.x);
      const x = Math.round(from.x + (to.x - from.x) * at);
      const y = Math.round(from.y + (to.y - from.y) * at) + index % 2 * 2;
      const dives = swim.rest > 0 && beat(0.8, 5, index * 1.7) === 0;
      one.setFrame(dives ? 2 : beat(0.5, 2, index * 0.3)).setFlipX(left).setPosition(x - 7, y - 8).setDepth(y);
    });
  }

  let glitter = [];
  const glints = Array.from({ length: RIVER_MOST.glints }, () => ({
    sprite: sprite('glint').setDepth(WATER).setVisible(false), age: between(-3, 0)
  }));
  function shine(seconds, most) {
    glints.forEach((one, index) => {
      one.age += seconds;
      if (one.age > 0.9 || !one.placed) {
        const tile = glitter[Math.floor(Math.random() * glitter.length)];
        if (!tile) return;
        const { x, y } = cityIso(...tile);
        one.placed = true;
        one.age = between(-1.5, -0.1);
        one.sprite.setPosition(Math.round(x + between(-14, 4)), Math.round(y + between(-6, 4)));
      }
      const on = one.age > 0 && index < most;
      one.sprite.setVisible(on);
      if (on) one.sprite.setFrame(Math.min(5, Math.floor(one.age / 0.15)));
    });
  }

  const wakes = [];
  // Foam behind the ship, on the side it comes from.
  function foam() {
    const ships = harbour.underWay();
    ships.forEach((ship, index) => {
      wakes[index] ??= sprite('wake').setDepth(WATER + 0.01);
      const wake = wakes[index].setVisible(Boolean(ship)).setFrame(beat(0.22, 4));
      if (!ship) return;
      const out = ship.phase === 'out';
      wake.setFlip(out, out).setAlpha(Math.min(1, ship.speed));
      if (out) wake.setPosition(ship.x - 6, ship.y - 10);
      else wake.setPosition(ship.x - 126 - 50, ship.y - 62 - 25);
    });
  }

  const porters = [];
  // The dock is one picture that sorts by its middle: they walk on top of it.
  const deck = cityIso(11.5, 15).y + 1;
  const onDeck = (person) => {
    person.sprite.setDepth(deck + person.y / 1e4);
    person.shadow.setDepth(deck - 0.5);
  };
  function carry(seconds, docked) {
    if (docked && !porters.length) {
      GANGWAYS.slice(0, RIVER_MOST.porters).forEach((way, index) => {
        const person = makePerson(...way[0], LOADS[index]);
        porters.push(Object.assign(person, { way, onBoard: false, wait: index * 2.5, loaded: index }));
        onDeck(person);
      });
    }
    for (const person of [...porters]) {
      if (person.wait > 0) {
        person.wait -= seconds;
        continue;
      }
      if (!person.route.length) Object.assign(person, { route: person.onBoard ? [...person.way].reverse() : person.way, index: 1 });
      const there = movePerson(person, 20 * seconds);
      onDeck(person);
      if (!there) continue;
      person.onBoard = !person.onBoard;
      Object.assign(person, { route: [], look: (person.onBoard ? EMPTY : LOADS)[person.loaded], wait: between(0.6, 1.6) });
      // The last load is on: they go once they are back on the quay.
      if (!docked && !person.onBoard) {
        removePerson(person);
        porters.splice(porters.indexOf(person), 1);
      }
    }
  }

  let built = '';
  function settle() {
    const count = [city.roads, city.buildings, city.aqueducts, city.projects].map(({ length }) => length).join();
    if (count === built) return;
    built = count;
    glitter = glitterFor(city);
    const [newLane, newPond] = [laneFor(city), pondFor(city)];
    if (String(Object.values(newLane ?? {})) !== String(Object.values(lane ?? {}))) {
      boat?.sprite.destroy();
      boat = newLane && { sprite: sprite('fisher'), at: 0.7, to: 0.4, casting: null };
    }
    if (String(Object.values(newPond ?? {})) !== String(Object.values(pond ?? {}))) {
      ducks.forEach((one) => one.destroy());
      ducks = newPond ? ['drake', 'duck', 'duck'].slice(0, RIVER_MOST.ducks).map(sprite) : [];
      swim = { at: 0.2, to: 0.8, rest: 0 };
    }
    [lane, pond] = [newLane, newPond];
  }
  settle();
  return {
    settle, // once a day
    update(seconds, { night, wet }) {
      clock += seconds;
      moveBoat(seconds, !night && !wet);
      moveDucks(seconds, !night);
      shine(seconds, glintsFor({ night, wet }));
      foam();
      carry(seconds, harbour.docked() && !night);
    }
  };
}
