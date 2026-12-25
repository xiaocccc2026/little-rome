// Day, night and weather (#70): only how the city looks. Pure rules; the
// drawing is in src/sky-view.js. Nights follow real time, because a day of
// the game lasts two seconds. Nothing of this is saved.
import { dateOf } from './season.js';

// Seconds.
export const SKY = Object.freeze({ day: 180, dusk: 6, night: 45, dawn: 6 });
const ROUND = SKY.day + SKY.dusk + SKY.night + SKY.dawn;

// One round of the sky further. `hold` keeps the evening from starting,
// e.g. while the ground still turns to its new season.
export function nextSky(at, seconds, { hold = false } = {}) {
  if (hold && at <= SKY.day) return Math.min(SKY.day, at + seconds);
  return (at + seconds) % ROUND;
}
// 0 in daylight, 1 at night.
export function darknessAt(at) {
  if (at <= SKY.day) return 0;
  if (at < SKY.day + SKY.dusk) return (at - SKY.day) / SKY.dusk;
  if (at <= SKY.day + SKY.dusk + SKY.night) return 1;
  return Math.max(0, 1 - (at - SKY.day - SKY.dusk - SKY.night) / SKY.dawn);
}

// The same number for the same tile or day, always; 0 up to 1.
function chance(a, b = 0) {
  let hash = Math.imul(a + 101, 0x45d9f3b) ^ Math.imul(b + 57, 0x119de1f3);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

// Weather comes in spells of ten days, read off the date alone.
const SPELL = 10;
const WET = Object.freeze({ spring: 0.35, summer: 0.06, autumn: 0.4, winter: 0.5 });
export function weatherOn(day) {
  const { season } = dateOf(day);
  if (chance(Math.floor((day - 1) / SPELL)) >= WET[season]) return 'clear';
  return season === 'winter' ? 'snow' : 'rain';
}

// Homes with a light in the window, once it is this dark: one after the
// other. Empty and burning houses stay dark.
export const litHomes = (residences, darkness) => residences
  .filter(({ residents, fire, x, y }) => residents > 0 && !fire && darkness > 0.2 + 0.7 * chance(x, y));
export const litArt = (houseArt) => `lit-${houseArt}`;

// Where torches stand: beside the gates first, then where streets meet,
// then along the streets, a few tiles apart. `fits(x, y)` says whether one
// can be seen there.
export function torchTiles({ roads, walls }, { most = 14, apart = 4, fits = () => true } = {}) {
  const paved = new Set(roads.map(({ x, y }) => `${x},${y}`));
  const around = ({ x, y }) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter((tile) => paved.has(String(tile)));
  const gates = walls.filter(({ kind }) => kind.startsWith('wall-gate')).flatMap(around);
  const corners = roads.filter((road) => around(road).length > 2);
  const found = [];
  for (const [x, y] of [...gates, ...[...corners, ...roads].map((road) => [road.x, road.y])]) {
    if (found.length >= most) break;
    if (found.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) >= apart) && fits(x, y)) found.push([x, y]);
  }
  return found;
}

// Fewer people are out at night: two in three go home.
export const staysOut = (index) => index % 3 === 0;
