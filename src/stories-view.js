// What the stories (#114) look like in the streets: a couple walks the same
// way, with hearts over them on the day. The rules are in src/families.js.
import { partnerOf } from './families.js';
import { PALETTE } from './pixel-art.js';
import { STROLLERS } from './street-life.js';

const BEHIND = 0.45; // tiles, whoever moved in
const STEP_BEHIND = 12; // the same in map pixels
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

export function createStoriesView({ scene, city, cityIso, walkers }) {
  const walkerOf = (index) => walkers().find(({ who }) => who?.is === 'citizen' && who.index === index);
  const red = parseInt(PALETTE.R.slice(1), 16);

  function hearts(person) {
    for (let index = 0; index < 5; index += 1) {
      const heart = scene.add.graphics().setDepth(person.sprite.depth + 1).setAlpha(0);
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

  return {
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
      if (what === 'family_wedding' || what === 'family_birth') hearts(walkerOf(partnerOf(city, person)) ?? walker);
    }
  };
}
