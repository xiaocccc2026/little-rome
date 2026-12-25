// How houses grow (#8): farm -> granary -> market -> better homes.
// Levels are the pictures house-0 (tent) to house-7 (palace). Pure rules.
import { reachableRoads } from './orders.js';

export const MAX_HOUSE_LEVEL = 7;
// From this level on people want a market, not just food in the granary.
export const MARKET_LEVEL = 4;
// One house changes every few days, so the player can watch it happen.
export const GROW_DAYS = 6;

// The city reads centre-out: palace in the middle, tents at the edge.
function centreLevel({ x, y }) {
  const distance = Math.hypot(x - 5.5, y - 6);
  return distance < 1.2 ? MAX_HOUSE_LEVEL
    : Math.max(0, Math.min(MAX_HOUSE_LEVEL - 1, Math.round(7 - distance * 1.15)));
}
export const bestHouseLevel = (home) => Math.min(MAX_HOUSE_LEVEL, centreLevel(home) + 1);
export const startingHouseLevel = (home) => Math.max(0, centreLevel(home) - 1);

const besideRoad = ({ x, y }, roads) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => roads.has(`${x + dx},${y + dy}`));

// What this home still needs for the next level: 'best' when it is as
// good as it gets, null when it is ready to grow.
export function homeNeeds(city, home, roads = reachableRoads(city)) {
  const next = home.level + 1;
  if (!besideRoad(home, roads)) return 'road';
  if (next > bestHouseLevel(home)) return 'best';
  if (home.residents < next * 2) return 'people';
  if (city.foodStock <= 0) return 'food';
  if (next >= MARKET_LEVEL && !city.buildings.some(({ kind, complete }) => kind === 'market' && complete)) return 'market';
  return null;
}

// One step: the home with the most room to grow moves up; with an empty
// granary the best home falls back instead. Returns { home, change }.
export function growHouses(city) {
  const lived = city.residences.filter((home) => home.residents > 0);
  if (city.foodStock <= 0) {
    const home = lived.filter(({ level }) => level > 0).sort((a, b) => b.level - a.level)[0];
    if (!home) return null;
    home.level -= 1;
    return { home, change: -1 };
  }
  const roads = reachableRoads(city);
  const gap = (home) => bestHouseLevel(home) - home.level;
  const home = lived.filter((item) => homeNeeds(city, item, roads) === null)
    .sort((a, b) => gap(b) - gap(a) || b.residents - a.residents)[0];
  if (!home) return null;
  home.level += 1;
  return { home, change: 1 };
}
