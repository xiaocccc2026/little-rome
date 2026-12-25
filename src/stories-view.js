// What the stories (#114) look like in the streets: a couple walks the same
// way, with hearts over them on the day. The rules are in src/families.js.
import { partnerOf } from './families.js';
import { boatsAt } from './river-raids.js';
import { PALETTE } from './pixel-art.js';
import { STROLLERS } from './street-life.js';

const BEHIND = 0.45; // tiles, whoever moved in
const STEP_BEHIND = 12; // the same in map pixels
const BOATS = [[0, 16.6], [-3.5, 17.4], [-7, 16.4]]; // where they wait: upstream of the merchant ship
const AWAY = 34; // tiles down to where the river leaves the map
const HEART = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];

// The way someone walks: their own, or that of the one they moved in with.
export function wayOf(city, index) {
  const couple = city.stories.families.couples.find(({ b }) => b === index);
  return STROLLERS[couple ? couple.a : index].route;
}
// Where they set out: a little behind their partner.
export function startOf(city, index) {
  const route = wayOf(city, index);
  const [[x, y], [toX, toY]] = route;
  if (route === STROLLERS[index].route) return [x, y];
  return [x + Math.sign(toX - x) * BEHIND, y + Math.sign(toY - y) * BEHIND];
}

export function createStoriesView({ scene, city, cityIso, placeArt, walkers, calm = false, top }) {
  const walkerOf = (index) => walkers().find(({ who }) => who?.is === 'citizen' && who.index === index);
  const red = parseInt(PALETTE.R.slice(1), 16);

  function hearts(person) {
    for (let index = 0; index < 5; index += 1) {
      const heart = scene.add.graphics().setDepth(top).setAlpha(0);
      heart.fillStyle(red);
      HEART.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === 'r') heart.fillRect(x - 2, y, 1, 1); }));
      const rise = { by: 0 };
      scene.tweens.add({
        targets: rise, by: 1, delay: index * 350, duration: 1800,
        onUpdate: () => {
          heart.setAlpha(Math.min(1, (1 - rise.by) * 3));
          heart.setPosition(Math.round(person.x + Math.sin(rise.by * 6 + index) * 4 + (index % 3 - 1) * 5), Math.round(person.y - 26 - rise.by * 20));
        },
        onComplete: () => heart.destroy()
      });
    }
  }

  let boats = [];
  function showBoats() {
    const at = boatsAt(city);
    if (at === null) {
      boats.forEach(({ sprite }) => sprite.destroy());
      boats = [];
      return;
    }
    if (!boats.length) {
      boats = BOATS.map(([x, y]) => {
        const sprite = placeArt('bandit-boat', x, y);
        return { sprite, x, y, left: sprite.x, top: sprite.y, depth: sprite.depth };
      });
    }
    for (const { sprite, x, y, left, top, depth } of boats) {
      const [from, here] = [cityIso(x, y), cityIso(x - at * AWAY, y)];
      const [dx, dy] = [Math.round(here.x - from.x), Math.round(here.y - from.y)];
      sprite.setPosition(left + dx, top + dy).setDepth(depth + dy);
    }
  }

  return {
    update: showBoats,
    // Told once, on the day it happens.
    show({ what, person }) {
      const walker = walkerOf(person);
      if (!walker) return;
      if (what === 'family_wedding') {
        // They fall into step: whoever moves in joins the other.
        const { a, b } = city.stories.families.couples.at(-1);
        const [first, second] = [walkerOf(a), walkerOf(b)];
        if (first && second) {
          const next = cityIso(...(first.route[first.index] ?? first.route[0]));
          const far = Math.hypot(next.x - first.x, next.y - first.y) || 1;
          Object.assign(second, {
            route: first.route, index: first.index,
            x: first.x - (next.x - first.x) / far * STEP_BEHIND, y: first.y - (next.y - first.y) / far * STEP_BEHIND
          });
        }
      }
      // Above the roofs, and not for those who asked for calm.
      if (!calm && (what === 'family_wedding' || what === 'family_birth')) hearts(walkerOf(partnerOf(city, person)) ?? walker);
    }
  };
}
