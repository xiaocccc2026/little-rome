// How houses grow (#8, #43): food and a road first, then one service
// after another. Levels are the pictures house-0 (tent) to house-7
// (palace); the screen shows them as 1 to 8. Pure rules.
import { GROW_DAYS, GROW_SHARE, HOUSE_CAPACITY } from './balance.js';
import { isCold } from './events.js';
import { reachableRoads } from './orders.js';
import { servicesOf } from './services.js';
import { goodsAtHand } from './workshops.js';

export const MAX_HOUSE_LEVEL = 7;
// A few houses change every few days, so the player can watch it happen.
export { GROW_DAYS };
// What a house must have to reach each level, on top of all before it.
export const LEVEL_SERVICES = [
  [], [], [], ['well'], ['market'], ['temple', 'school', 'pottery'], ['bathhouse', 'oil'], ['library', 'theater', 'wine']
];
const CAPACITY = HOUSE_CAPACITY;
// Nobody is thrown out when a house falls back: it only takes no more in.
export const capacityOf = ({ level, residents = 0 }) => Math.max(CAPACITY[level], residents);

// The starting city reads centre-out: fine houses in the middle, tents
// at the edge. After that only services count.
export function startingHouseLevel({ x, y }) {
  const distance = Math.hypot(x - 5.5, y - 6);
  return Math.max(0, Math.min(MAX_HOUSE_LEVEL - 1, Math.round(7 - distance * 1.15)) - 1);
}

const besideRoad = ({ x, y }, roads) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => roads.has(`${x + dx},${y + dy}`));

// Everything homeNeeds has to look up, once for all homes.
export const surveyHomes = (city, options) => ({ roads: reachableRoads(city), served: servicesOf(city, options), goods: goodsAtHand(city) });

// The services and goods (#53) this home lacks for the next level. A house that already
// stands higher than its services allow keeps its level, but must catch
// up on all of them before it grows again.
export function missingServices(home, { served, goods = new Set() }) {
  const has = served.get(home) ?? new Set();
  return LEVEL_SERVICES.slice(0, home.level + 2).flat().filter((service) => !has.has(service) && !goods.has(service));
}

// What this home still needs for the next level: 'best' when it is as
// good as it gets, a service by name, null when it is ready to grow.
export function homeNeeds(city, home, survey = surveyHomes(city)) {
  if (!besideRoad(home, survey.roads)) return 'road';
  if (home.fire) return 'repair';
  if (home.level >= MAX_HOUSE_LEVEL) return 'best';
  if (home.residents < (home.level + 1) * 2) return 'people';
  if (city.foodStock <= 0) return 'food';
  return missingServices(home, survey)[0] ?? (isCold(city) ? 'cold' : null);
}

const setLevel = (home, change) => {
  home.level += change;
  home.capacity = capacityOf(home);
  return { home, change };
};

// Who grows next: the lowest home that has all it needs, then the fullest.
const readyHomes = (city, survey) => city.residences
  .filter((home) => home.residents > 0 && homeNeeds(city, home, survey) === null)
  .sort((a, b) => a.level - b.level || b.residents - a.residents);

// One step of the city: up to `most` houses grow, or one gets worse. The
// more homes are ready, the more grow at once, or a large city that started
// late would need years to catch up (#105). A festival makes things better
// faster, never worse (#44). Returns the changes.
export function growthStep(city, most = 1) {
  // A better house changes no road, service or stock: look once.
  const survey = surveyHomes(city);
  const steps = most * Math.max(1, Math.floor(readyHomes(city, survey).length / GROW_SHARE));
  const changes = [];
  while (changes.length < steps) {
    const change = growHouses(city, survey);
    if (!change) break;
    changes.push(change);
    if (change.change < 0) break;
  }
  return changes;
}

// One house: the next one moves up; with an empty granary the best home
// falls back instead. Returns { home, change }.
export function growHouses(city, survey = surveyHomes(city)) {
  if (city.foodStock <= 0) {
    // A villa (#175) does not fall back for one hungry spell: it goes
    // only after sixty days without its care (src/villa.js).
    const home = city.residences.filter(({ level, residents, villa }) => residents > 0 && level > 0 && !villa).sort((a, b) => b.level - a.level)[0];
    return home ? setLevel(home, -1) : null;
  }
  const [home] = readyHomes(city, survey);
  return home ? setLevel(home, 1) : null;
}
