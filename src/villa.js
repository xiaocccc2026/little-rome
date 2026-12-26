// The noble villa (#175): the finest home grows into the three empty
// tiles beside it, a 2x2 house with a garden court. Pure rules; the
// pictures are in src/city-art.js, the words in src/i18n.js and
// src/i18n-insight.js.
//
// A level-8 home (level 7 in the state) that a fountain, a temple and
// a theater or the arena all look after, whose people are 80 or more
// content for 30 days running, and that has three free tiles beside it
// for the garden, starts to grow. Building takes 10 days behind a
// fence. The same people live there and pay three tenths more tax; a
// city has at most four. Sixty days without the care or the contentment
// and it is a level-8 home again, the garden back to grass.
//
// The save only adds `home.villa`: the front tile of the 2x2, the day
// building finishes while it is being built, and how many days it has
// lacked its care. `home.villaReady` counts the 30 good days.
import { TREES, gardenTiles, villaDone } from './city-art.js';
import { MAX_HOUSE_LEVEL } from './housing.js';
import { MOOD_COLD, moodOf, surveyMood } from './mood.js';
import { ORDER_SPECS, isInsideWalls, takenTiles } from './orders.js';
import { riverKind } from './pixel-art.js';
import { servicesOf } from './services.js';

export const VILLA = Object.freeze({
  most: 4, mood: 80, readyDays: 30, buildDays: 10, lackDays: 60, tax: 1.3
});
export { villaDone };
export const villasOf = (city) => city.residences.filter((home) => home.villa);

// The arena looks after the whole city at once, as in src/mood.js.
const arenaOpen = (city) => city.buildings.some(({ kind, fire, workersAssigned = 0, workersRequired = 0 }) =>
  kind === 'arena' && !fire && workersAssigned * 2 >= workersRequired);

// Everything the daily step and the card look up, once for all homes.
export const surveyVillas = (city) => ({
  served: servicesOf(city), mood: surveyMood(city), arena: arenaOpen(city),
  taken: takenTiles(city),
  decor: new Set((city.decor ?? []).map(({ x, y }) => `${x},${y}`)),
  blueprint: new Set((city.blueprint ?? []).flatMap((piece) => (piece.tiles
    ?? Array.from({ length: (ORDER_SPECS[piece.kind]?.tiles?.[0] ?? 1) * (ORDER_SPECS[piece.kind]?.tiles?.[1] ?? 1) },
      (_, i) => [piece.x - (i % (ORDER_SPECS[piece.kind]?.tiles?.[0] ?? 1)), piece.y - Math.floor(i / (ORDER_SPECS[piece.kind]?.tiles?.[0] ?? 1))])).map(String))),
  trees: new Set(TREES.map(({ x, y }) => `${x},${y}`))
});

// What this home still lacks for a villa, worst first: 'fountain',
// 'temple', 'shows', 'mood' or 'garden'. Empty means it may grow (the
// count of villas is the city's, checked where one starts).
export function villaLacks(city, home, survey = surveyVillas(city)) {
  const has = survey.served.get(home) ?? new Set();
  const lacks = [];
  if (!has.has('fountain')) lacks.push('fountain');
  if (!has.has('temple')) lacks.push('temple');
  if (!has.has('theater') && !survey.arena) lacks.push('shows');
  if (moodOf(city, home, survey.mood).score < VILLA.mood) lacks.push('mood');
  if (!home.villa && !gardenFor(city, home, survey)) lacks.push('garden');
  return lacks;
}

// The front tile of a 2x2 whose other three tiles are empty grass
// inside the walls: no road, tree, decoration, building or drawn plan.
// The garden goes behind the house first, then to either side.
export function gardenFor(city, home, survey = surveyVillas(city)) {
  const fronts = [[home.x, home.y], [home.x + 1, home.y], [home.x, home.y + 1], [home.x + 1, home.y + 1]];
  for (const [fx, fy] of fronts) {
    const garden = [[fx - 1, fy - 1], [fx, fy - 1], [fx - 1, fy], [fx, fy]]
      .filter(([x, y]) => x !== home.x || y !== home.y);
    const free = garden.every(([x, y]) => {
      const key = `${x},${y}`;
      return isInsideWalls(city, x, y) && riverKind(x + 4, y) === 'grass'
        && !survey.taken.has(key) && !survey.decor.has(key)
        && !survey.blueprint.has(key) && !survey.trees.has(key);
    });
    if (free) return { x: fx, y: fy };
  }
  return null;
}

const caredFor = (city, home, survey) => home.level >= MAX_HOUSE_LEVEL && home.residents > 0 && !home.fire
  && villaLacks(city, home, survey).filter((lack) => lack !== 'garden').length === 0;

// A winter without firewood makes people less content, and the card
// promises homes do not get worse for it (#175): if the cold is the
// only reason the mood is under the line, the day does not count
// towards the sixty that take the villa away. Any other lack, or a
// mood that would be under the line anyway, still counts.
const coldOnly = (city, home, survey) => {
  const lacks = villaLacks(city, home, survey).filter((lack) => lack !== 'garden');
  if (lacks.length !== 1 || lacks[0] !== 'mood' || !survey.mood.cold) return false;
  return moodOf(city, home, survey.mood).score + MOOD_COLD >= VILLA.mood;
};

// One day of villas. Returns what happened: [{ type, home }] with type
// 'villa-started', 'villa-done' or 'villa-gone'.
export function advanceVillas(city) {
  const survey = surveyVillas(city);
  const news = [];
  for (const home of city.residences) {
    if (home.villa?.until !== undefined) {
      if (city.gameDay >= home.villa.until) {
        delete home.villa.until;
        home.villa.lack = 0;
        news.push({ type: 'villa-done', home });
      }
      continue;
    }
    if (villaDone(home)) {
      home.villa.lack = caredFor(city, home, survey) ? 0
        : coldOnly(city, home, survey) ? (home.villa.lack ?? 0) : (home.villa.lack ?? 0) + 1;
      if (home.villa.lack >= VILLA.lackDays) {
        const tiles = gardenTiles(home);
        delete home.villa;
        home.villaReady = 0;
        news.push({ type: 'villa-gone', home, tiles });
      }
      continue;
    }
    if (home.level < MAX_HOUSE_LEVEL || home.residents <= 0 || home.fire) {
      home.villaReady = 0;
      continue;
    }
    const front = villaLacks(city, home, survey).length === 0 ? gardenFor(city, home, survey) : null;
    home.villaReady = front ? (home.villaReady ?? 0) + 1 : 0;
    if (front && home.villaReady >= VILLA.readyDays && villasOf(city).length < VILLA.most) {
      home.villa = { x: front.x, y: front.y, until: city.gameDay + VILLA.buildDays };
      home.villaReady = 0;
      news.push({ type: 'villa-started', home });
      // The garden is taken from today: the next home may not plan on it.
      gardenTiles(home).forEach(([x, y]) => survey.taken.add(`${x},${y}`));
    }
  }
  return news;
}

// For the card and the advisor: where this home stands with a villa.
export function villaInfo(city, home, survey = surveyVillas(city)) {
  if (home.villa?.until !== undefined) {
    return { state: 'building', days: Math.max(1, home.villa.until - city.gameDay), lacks: [] };
  }
  if (villaDone(home)) return { state: 'done', days: home.villa.lack ?? 0, lacks: villaLacks(city, home, survey) };
  if (home.level < MAX_HOUSE_LEVEL) return { state: 'none', days: 0, lacks: [] };
  const lacks = villaLacks(city, home, survey);
  if (!lacks.length && villasOf(city).length >= VILLA.most) lacks.push('cap');
  return { state: lacks.length ? 'waiting' : 'ready', days: home.villaReady ?? 0, lacks };
}

// For src/city-save.js: a front tile that holds the home, whole days.
export const isVilla = (home) => home.villa === undefined || (
  Number.isInteger(home.villa?.x) && Number.isInteger(home.villa?.y)
  && Math.abs(home.villa.x - home.x) <= 1 && home.villa.x >= home.x
  && Math.abs(home.villa.y - home.y) <= 1 && home.villa.y >= home.y
  && (home.villa.until === undefined || (Number.isInteger(home.villa.until) && home.villa.until >= 1))
  && (home.villa.lack === undefined || (Number.isInteger(home.villa.lack) && home.villa.lack >= 0))
  && (home.villaReady === undefined || (Number.isInteger(home.villaReady) && home.villaReady >= 0)));
